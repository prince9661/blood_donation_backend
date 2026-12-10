import { adminRepository } from '../repositories/admin.repository.js';
import { bloodRequestRepository } from '../repositories/bloodRequest.repository.js';
import { hospitalRepository } from '../repositories/hospital.repository.js';
import { responseRepository } from '../repositories/response.repository.js';
import { userRepository } from '../repositories/user.repository.js';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../utils/ApiError.js';
import { getCompatibleRecipientGroups } from '../utils/bloodCompatibility.js';
import { escalationService } from './escalation.service.js';

function sanitizeRequestForViewer(request, viewer, donorResponse) {
  const isOwner = viewer && request.requester_id === viewer.id;
  const isAdmin = viewer && viewer.role === 'admin';
  const isHospital = viewer && viewer.role === 'hospital';
  const hasAccepted = donorResponse && donorResponse.status === 'accepted';

  if (isOwner || isAdmin || isHospital || hasAccepted) {
    return request;
  }

  return {
    ...request,
    lat: null,
    lng: null,
    address: null,
    contact_phone: null,
    location_hidden: true,
  };
}

export const bloodRequestService = {
  async create(requesterId, input) {
    let hospitalId = input.hospitalId || null;
    if (hospitalId) {
      const hospital = await hospitalRepository.findById(hospitalId);
      if (!hospital || hospital.verification_status !== 'approved') {
        throw new BadRequestError('Selected hospital is not verified');
      }
    } else {
      hospitalId = await hospitalRepository.findNearestApprovedHospitalId(input.lat, input.lng);
    }

    const expiresAt = input.expiresAt
      ? new Date(input.expiresAt)
      : new Date(Date.now() + 24 * 60 * 60 * 1000);

    const created = await bloodRequestRepository.create({
      requesterId,
      hospitalId,
      patientName: input.patientName,
      bloodGroup: input.bloodGroup,
      unitsNeeded: input.unitsNeeded,
      urgency: input.urgency,
      lat: input.lat,
      lng: input.lng,
      address: input.address,
      city: input.city,
      contactPhone: input.contactPhone,
      note: input.note,
      expiresAt,
    });

    await escalationService.startForRequest(created.id);
    return bloodRequestRepository.findById(created.id);
  },

  async list(filters, pagination) {
    return bloodRequestRepository.list({ ...filters, ...pagination });
  },

  async listMine(userId, filters, pagination) {
    return bloodRequestRepository.list({ ...filters, requesterId: userId, ...pagination });
  },

  async listNearby(userId, { radiusKm = 15, lat, lng }, pagination) {
    const user = await userRepository.findById(userId);
    if (!user || !user.blood_group) {
      throw new BadRequestError('Donor profile with blood group is required');
    }

    const useLat = lat ?? user.lat;
    const useLng = lng ?? user.lng;
    if (useLat === null || useLat === undefined || useLng === null || useLng === undefined) {
      throw new BadRequestError('Location is required. Update your location first or pass lat/lng.');
    }

    const compatibleRecipientGroups = getCompatibleRecipientGroups(user.blood_group);
    return bloodRequestRepository.listNearbyOpenForDonor({
      lat: useLat,
      lng: useLng,
      radiusKm,
      compatibleRecipientGroups,
      requesterId: userId,
      ...pagination,
    });
  },

  async getById(id, viewer) {
    const request = await bloodRequestRepository.findById(id);
    if (!request) throw new NotFoundError('Blood request not found');

    let donorResponse = null;
    if (viewer && viewer.role === 'user') {
      donorResponse = await responseRepository.findByRequestAndDonor(id, viewer.id);
    }

    return sanitizeRequestForViewer(request, viewer, donorResponse);
  },

  async update(id, user, input) {
    const request = await bloodRequestRepository.findById(id);
    if (!request) throw new NotFoundError('Blood request not found');
    if (request.requester_id !== user.id && user.role !== 'admin') {
      throw new ForbiddenError('Only the requester can edit this blood request');
    }
    if (request.status !== 'open') {
      throw new BadRequestError('Only open requests can be edited');
    }

    const fields = {};
    if (input.patientName !== undefined) fields.patient_name = input.patientName;
    if (input.unitsNeeded !== undefined) fields.units_needed = input.unitsNeeded;
    if (input.urgency !== undefined) fields.urgency = input.urgency;
    if (input.address !== undefined) fields.address = input.address;
    if (input.city !== undefined) fields.city = input.city;
    if (input.contactPhone !== undefined) fields.contact_phone = input.contactPhone;
    if (input.note !== undefined) fields.note = input.note;
    if (input.expiresAt !== undefined) fields.expires_at = new Date(input.expiresAt);
    if (input.lat !== undefined && input.lng !== undefined) {
      fields.lat = input.lat;
      fields.lng = input.lng;
    }

    return bloodRequestRepository.update(id, fields);
  },

  async cancel(id, user) {
    const request = await bloodRequestRepository.findById(id);
    if (!request) throw new NotFoundError('Blood request not found');
    if (request.requester_id !== user.id && user.role !== 'admin') {
      throw new ForbiddenError('Only the requester or admin can cancel this request');
    }
    if (request.status !== 'open') {
      throw new BadRequestError(`Cannot cancel request in status ${request.status}`);
    }

    const updated = await bloodRequestRepository.updateStatus(id, 'cancelled', {
      cancelled_at: new Date(),
    });
    await escalationService.cancelPendingForRequest(id);
    return updated;
  },

  async fulfil(id, user) {
    const request = await bloodRequestRepository.findById(id);
    if (!request) throw new NotFoundError('Blood request not found');

    const isOwner = request.requester_id === user.id;
    const isAdmin = user.role === 'admin';
    let isAssignedHospital = false;
    if (user.role === 'hospital') {
      const hosp = await hospitalRepository.findByUserId(user.id);
      isAssignedHospital = hosp && request.hospital_id === hosp.id;
    }

    if (!isOwner && !isAdmin && !isAssignedHospital) {
      throw new ForbiddenError('Insufficient permissions to fulfil this request');
    }

    if (request.status !== 'open') {
      throw new BadRequestError(`Cannot fulfil request in status ${request.status}`);
    }

    const updated = await bloodRequestRepository.updateStatus(id, 'fulfilled', {
      fulfilled_at: new Date(),
    });
    await escalationService.cancelPendingForRequest(id);
    return updated;
  },

  async manualEscalate(id, user) {
    const request = await bloodRequestRepository.findById(id);
    if (!request) throw new NotFoundError('Blood request not found');
    if (request.requester_id !== user.id && user.role !== 'admin') {
      throw new ForbiddenError('Only the requester or admin can escalate this request');
    }
    if (request.status !== 'open') {
      throw new BadRequestError('Only open requests can be escalated');
    }

    const nextStage = Math.min(4, (request.current_stage || 1) + 1);
    return escalationService.processStage(id, nextStage);
  },

  async respond(requestId, donorId, { status, note }) {
    const request = await bloodRequestRepository.findById(requestId);
    if (!request) throw new NotFoundError('Blood request not found');
    if (request.status !== 'open') {
      throw new BadRequestError('This blood request is no longer open');
    }
    if (request.requester_id === donorId) {
      throw new BadRequestError('Requester cannot respond to their own request');
    }

    const response = await responseRepository.upsert({
      requestId,
      donorId,
      status,
      note,
    });

    if (status === 'accepted') {
      const acceptedCount = await responseRepository.countAcceptedByRequest(requestId);
      if (acceptedCount >= request.units_needed) {
        await escalationService.cancelPendingForRequest(requestId);
      }
      return {
        response,
        request, // Reveal exact location and phone now that donor accepted
      };
    }

    return { response };
  },

  async listResponses(requestId, user, pagination) {
    const request = await bloodRequestRepository.findById(requestId);
    if (!request) throw new NotFoundError('Blood request not found');

    const isOwner = request.requester_id === user.id;
    const isAdmin = user.role === 'admin';
    let isHospital = false;
    if (user.role === 'hospital') {
      const hosp = await hospitalRepository.findByUserId(user.id);
      isHospital = Boolean(hosp && (!request.hospital_id || request.hospital_id === hosp.id));
    }

    if (!isOwner && !isAdmin && !isHospital) {
      throw new ForbiddenError('Only requester, hospital, or admin can view responses');
    }

    const result = await responseRepository.listByRequest(requestId, pagination);
    const sanitized = result.items.map((item) => {
      if (item.status === 'accepted') return item;
      return {
        ...item,
        donor_phone: null,
        donor_lat: null,
        donor_lng: null,
      };
    });

    return { items: sanitized, total: result.total };
  },

  async withdrawResponse(requestId, responseId, donorId) {
    const response = await responseRepository.findById(responseId);
    if (!response || response.request_id !== requestId) {
      throw new NotFoundError('Response not found');
    }
    if (response.donor_id !== donorId) {
      throw new ForbiddenError('You can only withdraw your own response');
    }
    if (response.status === 'withdrawn') {
      throw new BadRequestError('Response is already withdrawn');
    }

    return responseRepository.updateStatus(responseId, 'withdrawn');
  },

  async reportRequest(requestId, reporterId, { reason, description }) {
    const request = await bloodRequestRepository.findById(requestId);
    if (!request) throw new NotFoundError('Blood request not found');

    return adminRepository.createReport({
      requestId,
      reporterId,
      reason,
      description,
    });
  },
};

