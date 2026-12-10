import { db } from '../config/database.js';
import { adminRepository } from '../repositories/admin.repository.js';
import { bloodRequestRepository } from '../repositories/bloodRequest.repository.js';
import { donationRepository } from '../repositories/donation.repository.js';
import { hospitalRepository } from '../repositories/hospital.repository.js';
import { pointsRepository } from '../repositories/points.repository.js';
import { settingsRepository } from '../repositories/settings.repository.js';
import { userRepository } from '../repositories/user.repository.js';
import { NotFoundError } from '../utils/ApiError.js';
import { escalationService } from './escalation.service.js';

export const adminService = {
  async listUsers(filters, pagination) {
    return userRepository.listAdmin({ ...filters, ...pagination });
  },

  async getUserDetail(userId) {
    const user = await userRepository.findById(userId);
    if (!user) throw new NotFoundError('User not found');
    const [points, badges] = await Promise.all([
      pointsRepository.getUserBalance(userId),
      pointsRepository.getUserBadges(userId),
    ]);
    return { ...user, pointsBalance: points, badges };
  },

  async updateUserStatus(adminId, userId, status, ipAddress) {
    const existing = await userRepository.findById(userId);
    if (!existing) throw new NotFoundError('User not found');

    const updated = await db.transaction(async (trx) => {
      const row = await userRepository.updateStatus(userId, status, trx);
      await adminRepository.createAuditLog(
        {
          actorId: adminId,
          action: 'USER_STATUS_UPDATED',
          entityType: 'user',
          entityId: userId,
          metadata: { previousStatus: existing.status, newStatus: status },
          ipAddress,
        },
        trx
      );
      return row;
    });

    return updated;
  },

  async listHospitals(filters, pagination) {
    return hospitalRepository.list({ ...filters, ...pagination });
  },

  async verifyHospital(adminId, hospitalId, { status, rejectionReason }, ipAddress) {
    const existing = await hospitalRepository.findById(hospitalId);
    if (!existing) throw new NotFoundError('Hospital not found');

    return db.transaction(async (trx) => {
      const updated = await hospitalRepository.updateVerification(
        hospitalId,
        { status, adminId, rejectionReason },
        trx
      );
      await adminRepository.createAuditLog(
        {
          actorId: adminId,
          action: 'HOSPITAL_VERIFICATION_UPDATED',
          entityType: 'hospital',
          entityId: hospitalId,
          metadata: { previousStatus: existing.verification_status, newStatus: status, rejectionReason },
          ipAddress,
        },
        trx
      );
      return updated;
    });
  },

  async listBloodRequests(filters, pagination) {
    return bloodRequestRepository.list({ ...filters, ...pagination });
  },

  async updateBloodRequestStatus(adminId, requestId, status, ipAddress) {
    const existing = await bloodRequestRepository.findById(requestId);
    if (!existing) throw new NotFoundError('Blood request not found');

    const updated = await db.transaction(async (trx) => {
      const row = await bloodRequestRepository.updateStatus(requestId, status, {}, trx);
      await adminRepository.createAuditLog(
        {
          actorId: adminId,
          action: 'BLOOD_REQUEST_STATUS_UPDATED',
          entityType: 'blood_request',
          entityId: requestId,
          metadata: { previousStatus: existing.status, newStatus: status },
          ipAddress,
        },
        trx
      );
      return row;
    });

    if (status !== 'open') {
      await escalationService.cancelPendingForRequest(requestId);
    }

    return updated;
  },

  async listDonations(filters, pagination) {
    return donationRepository.list({ ...filters, ...pagination });
  },

  async adjustPoints(adminId, { userId, points, reason, description }, ipAddress) {
    const user = await userRepository.findById(userId);
    if (!user) throw new NotFoundError('User not found');

    return db.transaction(async (trx) => {
      const entry = await pointsRepository.addLedgerEntry(
        {
          userId,
          points,
          reason: reason || 'admin_adjustment',
          description,
          createdBy: adminId,
        },
        trx
      );
      await adminRepository.createAuditLog(
        {
          actorId: adminId,
          action: 'POINTS_ADJUSTED',
          entityType: 'user',
          entityId: userId,
          metadata: { points, reason, description },
          ipAddress,
        },
        trx
      );
      const balance = await pointsRepository.getUserBalance(userId, trx);
      return { entry, balance };
    });
  },

  async getStats() {
    return adminRepository.getStats();
  },

  async listReports(filters, pagination) {
    return adminRepository.listReports({ ...filters, ...pagination });
  },

  async resolveReport(adminId, reportId, { status, resolutionNote }, ipAddress) {
    const existing = await adminRepository.findReportById(reportId);
    if (!existing) throw new NotFoundError('Report not found');

    return db.transaction(async (trx) => {
      const updated = await adminRepository.resolveReport(
        reportId,
        { status, resolvedBy: adminId, resolutionNote },
        trx
      );
      await adminRepository.createAuditLog(
        {
          actorId: adminId,
          action: 'REPORT_RESOLVED',
          entityType: 'report',
          entityId: reportId,
          metadata: { status, resolutionNote },
          ipAddress,
        },
        trx
      );
      return updated;
    });
  },

  async getSettings() {
    return settingsRepository.getAll();
  },

  async updateSettings(adminId, updates, ipAddress) {
    return db.transaction(async (trx) => {
      const results = [];
      for (const [key, value] of Object.entries(updates)) {
        const row = await settingsRepository.upsert(key, value, undefined, trx);
        results.push(row);
      }
      await adminRepository.createAuditLog(
        {
          actorId: adminId,
          action: 'SETTINGS_UPDATED',
          entityType: 'settings',
          entityId: Object.keys(updates).join(','),
          metadata: updates,
          ipAddress,
        },
        trx
      );
      return results;
    });
  },

  async listAuditLogs(filters, pagination) {
    return adminRepository.listAuditLogs({ ...filters, ...pagination });
  },
};

