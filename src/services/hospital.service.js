import { db } from '../config/database.js';
import { bloodRequestRepository } from '../repositories/bloodRequest.repository.js';
import { donationRepository } from '../repositories/donation.repository.js';
import { hospitalRepository } from '../repositories/hospital.repository.js';
import { userRepository } from '../repositories/user.repository.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../utils/ApiError.js';
import { hashPassword } from '../utils/crypto.js';
import { escalationService } from './escalation.service.js';

export const hospitalService = {
  async register(input) {
    const existing = await userRepository.findByEmailWithPassword(input.email);
    if (existing) {
      throw new ConflictError('An account with this email already exists', 'EMAIL_IN_USE');
    }

    const passwordHash = await hashPassword(input.password);
    return db.transaction(async (trx) => {
      const user = await userRepository.createUserWithProfile(
        {
          email: input.email,
          passwordHash,
          name: input.name,
          phone: input.phone,
          role: 'hospital',
          emailVerified: false,
        },
        null,
        trx
      );

      const hospital = await hospitalRepository.create(
        {
          userId: user.id,
          name: input.name,
          email: input.email,
          phone: input.phone,
          address: input.address,
          city: input.city,
          licenseNumber: input.licenseNumber,
          lat: input.lat,
          lng: input.lng,
        },
        trx
      );

      return hospital;
    });
  },

  async list(filters, pagination) {
    return hospitalRepository.list({
      verificationStatus: 'approved',
      city: filters.city,
      ...pagination,
    });
  },

  async nearby(query, pagination) {
    return hospitalRepository.findNearby({
      lat: query.lat,
      lng: query.lng,
      radiusKm: query.radiusKm,
      ...pagination,
    });
  },

  async getById(id) {
    const hospital = await hospitalRepository.findById(id);
    if (!hospital) throw new NotFoundError('Hospital not found');
    const inventory = await hospitalRepository.getInventory(id);
    return { ...hospital, inventory };
  },

  async getMyHospitalOrThrow(userId) {
    const hospital = await hospitalRepository.findByUserId(userId);
    if (!hospital) throw new NotFoundError('Hospital profile not found');
    return hospital;
  },

  async updateMe(userId, input) {
    const hospital = await this.getMyHospitalOrThrow(userId);
    const fields = {};
    if (input.name !== undefined) fields.name = input.name;
    if (input.phone !== undefined) fields.phone = input.phone;
    if (input.address !== undefined) fields.address = input.address;
    if (input.city !== undefined) fields.city = input.city;
    if (input.licenseNumber !== undefined) fields.license_number = input.licenseNumber;
    if (input.lat !== undefined && input.lng !== undefined) {
      fields.lat = input.lat;
      fields.lng = input.lng;
    }

    return hospitalRepository.update(hospital.id, fields);
  },

  async getMyInventory(userId) {
    const hospital = await this.getMyHospitalOrThrow(userId);
    return hospitalRepository.getInventory(hospital.id);
  },

  async updateMyInventory(userId, bloodGroup, unitsAvailable) {
    const hospital = await this.getMyHospitalOrThrow(userId);
    if (hospital.verification_status !== 'approved') {
      throw new ForbiddenError('Hospital must be approved by an admin to manage inventory');
    }
    return hospitalRepository.upsertInventoryUnit(hospital.id, bloodGroup, unitsAvailable);
  },

  async getMyRequests(userId, pagination) {
    const hospital = await this.getMyHospitalOrThrow(userId);
    const baseQuery = db('blood_requests as br')
      .where('br.hospital_id', hospital.id)
      .orderBy('br.created_at', 'desc');

    const [{ count }] = await baseQuery.clone().clearOrder().count('br.id as count');
    const items = await baseQuery
      .clone()
      .select('br.*')
      .limit(pagination.limit)
      .offset(pagination.offset);

    return { items, total: Number(count) };
  },

  async acceptRequestFromStock(userId, requestId) {
    const hospital = await this.getMyHospitalOrThrow(userId);
    if (hospital.verification_status !== 'approved') {
      throw new ForbiddenError('Hospital must be approved by an admin');
    }

    const request = await bloodRequestRepository.findById(requestId);
    if (!request) throw new NotFoundError('Blood request not found');
    if (request.status !== 'open') {
      throw new BadRequestError('Blood request is no longer open');
    }

    const updated = await db.transaction(async (trx) => {
      const decremented = await hospitalRepository.decrementInventoryUnit(
        hospital.id,
        request.blood_group,
        request.units_needed,
        trx
      );
      if (!decremented || decremented.length === 0) {
        throw new BadRequestError(
          `Insufficient ${request.blood_group} stock to fulfil ${request.units_needed} unit(s)`
        );
      }

      return bloodRequestRepository.updateStatus(
        requestId,
        'fulfilled',
        {
          hospital_id: hospital.id,
          units_fulfilled: request.units_needed,
          fulfilled_at: trx.fn.now(),
        },
        trx
      );
    });

    await escalationService.cancelPendingForRequest(requestId);
    return updated;
  },

  async getMyDonations(userId, pagination) {
    const hospital = await this.getMyHospitalOrThrow(userId);
    return donationRepository.list({ hospitalId: hospital.id, ...pagination });
  },
};

