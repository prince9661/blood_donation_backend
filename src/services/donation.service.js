import { db } from '../config/database.js';
import { bloodRequestRepository } from '../repositories/bloodRequest.repository.js';
import { donationRepository } from '../repositories/donation.repository.js';
import { hospitalRepository } from '../repositories/hospital.repository.js';
import { pointsRepository } from '../repositories/points.repository.js';
import { settingsRepository } from '../repositories/settings.repository.js';
import { userRepository } from '../repositories/user.repository.js';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../utils/ApiError.js';
import { escalationService } from './escalation.service.js';
import { pointsService } from './points.service.js';

export const donationService = {
  async recordDonation(hospitalUserId, input) {
    const hospital = await hospitalRepository.findByUserId(hospitalUserId);
    if (!hospital) throw new NotFoundError('Hospital profile not found');
    if (hospital.verification_status !== 'approved') {
      throw new ForbiddenError('Only approved hospitals can record donations');
    }

    const donor = await userRepository.findById(input.donorId);
    if (!donor || donor.role !== 'user') {
      throw new NotFoundError('Donor not found');
    }

    if (input.requestId) {
      const request = await bloodRequestRepository.findById(input.requestId);
      if (!request) throw new NotFoundError('Blood request not found');
    }

    return donationRepository.create({
      requestId: input.requestId || null,
      donorId: input.donorId,
      hospitalId: hospital.id,
      bloodGroup: input.bloodGroup || donor.blood_group,
      units: input.units || 1,
      recordedBy: hospitalUserId,
    });
  },

  async confirmDonation(hospitalUserId, donationId) {
    const hospital = await hospitalRepository.findByUserId(hospitalUserId);
    if (!hospital) throw new NotFoundError('Hospital profile not found');
    if (hospital.verification_status !== 'approved') {
      throw new ForbiddenError('Only approved hospitals can confirm donations');
    }

    let requestToCancel = null;

    const result = await db.transaction(async (trx) => {
      const donation = await trx('donations').where({ id: donationId }).forUpdate().first();
      if (!donation) throw new NotFoundError('Donation not found');
      if (donation.hospital_id !== hospital.id) {
        throw new ForbiddenError('You can only confirm donations at your hospital');
      }
      if (donation.status !== 'pending') {
        throw new BadRequestError(`Donation is already ${donation.status}`);
      }

      const confirmed = await donationRepository.updateStatus(
        donationId,
        { status: 'confirmed', confirmedBy: hospitalUserId },
        trx
      );

      await userRepository.updateLastDonation(donation.donor_id, confirmed.donated_at, trx);

      const settings = await settingsRepository.getMap(trx);
      const basePoints = Number(settings.points_per_donation ?? 100);
      const criticalBonus = Number(settings.critical_bonus_points ?? 50);

      let totalPoints = basePoints;
      let isCritical = false;

      if (donation.request_id) {
        const reqRow = await bloodRequestRepository.findById(donation.request_id, trx);
        if (reqRow) {
          if (reqRow.urgency === 'critical') {
            isCritical = true;
            totalPoints += criticalBonus;
          }
          const updatedReq = await bloodRequestRepository.incrementUnitsFulfilled(
            reqRow.id,
            donation.units,
            trx
          );
          if (
            updatedReq.status === 'open' &&
            updatedReq.units_fulfilled >= updatedReq.units_needed
          ) {
            await bloodRequestRepository.updateStatus(
              reqRow.id,
              'fulfilled',
              { fulfilled_at: trx.fn.now() },
              trx
            );
            requestToCancel = reqRow.id;
          }
        }
      }

      const ledgerEntry = await pointsRepository.addLedgerEntry(
        {
          userId: donation.donor_id,
          donationId: donation.id,
          points: totalPoints,
          reason: isCritical ? 'critical_donation_confirmed' : 'donation_confirmed',
          description: `Confirmed ${donation.units} unit(s) of ${donation.blood_group} blood`,
          createdBy: hospitalUserId,
        },
        trx
      );

      const newlyAwardedBadges = await pointsService.evaluateAndAwardBadges(donation.donor_id, trx);

      return {
        donation: await donationRepository.findById(donation.id, trx),
        pointsAwarded: totalPoints,
        ledgerEntry,
        newlyAwardedBadges,
      };
    });

    if (requestToCancel) {
      await escalationService.cancelPendingForRequest(requestToCancel);
    }

    return result;
  },

  async rejectDonation(hospitalUserId, donationId, reason) {
    const hospital = await hospitalRepository.findByUserId(hospitalUserId);
    if (!hospital) throw new NotFoundError('Hospital profile not found');

    const donation = await donationRepository.findById(donationId);
    if (!donation) throw new NotFoundError('Donation not found');
    if (donation.hospital_id !== hospital.id) {
      throw new ForbiddenError('You can only reject donations at your hospital');
    }
    if (donation.status !== 'pending') {
      throw new BadRequestError(`Donation is already ${donation.status}`);
    }

    return donationRepository.updateStatus(donationId, {
      status: 'rejected',
      confirmedBy: hospitalUserId,
      rejectionReason: reason,
    });
  },

  async getById(id, user) {
    const donation = await donationRepository.findById(id);
    if (!donation) throw new NotFoundError('Donation not found');

    if (user.role === 'admin') return donation;
    if (user.role === 'user' && donation.donor_id === user.id) return donation;
    if (user.role === 'hospital') {
      const hospital = await hospitalRepository.findByUserId(user.id);
      if (hospital && donation.hospital_id === hospital.id) return donation;
    }

    throw new ForbiddenError('Insufficient permissions to view this donation');
  },
};

