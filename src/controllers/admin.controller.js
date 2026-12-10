import { adminService } from '../services/admin.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

export const adminController = {
  listUsers: asyncHandler(async (req, res) => {
    const pagination = parsePagination(req.query);
    const { status, role, search } = req.query;
    const { items, total } = await adminService.listUsers({ status, role, search }, pagination);
    return sendSuccess(res, {
      data: items,
      meta: buildPaginationMeta({ ...pagination, total }),
      message: 'Users retrieved',
    });
  }),

  getUserDetail: asyncHandler(async (req, res) => {
    const user = await adminService.getUserDetail(req.params.id);
    return sendSuccess(res, { data: user, message: 'User details retrieved' });
  }),

  updateUserStatus: asyncHandler(async (req, res) => {
    const updated = await adminService.updateUserStatus(
      req.user.id,
      req.params.id,
      req.body.status,
      req.ip
    );
    return sendSuccess(res, { data: updated, message: 'User status updated' });
  }),

  listHospitals: asyncHandler(async (req, res) => {
    const pagination = parsePagination(req.query);
    const { status: verificationStatus, city } = req.query;
    const { items, total } = await adminService.listHospitals(
      { verificationStatus, city },
      pagination
    );
    return sendSuccess(res, {
      data: items,
      meta: buildPaginationMeta({ ...pagination, total }),
      message: 'Hospitals retrieved',
    });
  }),

  verifyHospital: asyncHandler(async (req, res) => {
    const updated = await adminService.verifyHospital(
      req.user.id,
      req.params.id,
      req.body,
      req.ip
    );
    return sendSuccess(res, { data: updated, message: 'Hospital verification updated' });
  }),

  listBloodRequests: asyncHandler(async (req, res) => {
    const pagination = parsePagination(req.query);
    const { status, bloodGroup, urgency } = req.query;
    const { items, total } = await adminService.listBloodRequests(
      { status, bloodGroup, urgency },
      pagination
    );
    return sendSuccess(res, {
      data: items,
      meta: buildPaginationMeta({ ...pagination, total }),
      message: 'Blood requests retrieved',
    });
  }),

  updateBloodRequestStatus: asyncHandler(async (req, res) => {
    const updated = await adminService.updateBloodRequestStatus(
      req.user.id,
      req.params.id,
      req.body.status,
      req.ip
    );
    return sendSuccess(res, { data: updated, message: 'Blood request status updated' });
  }),

  listDonations: asyncHandler(async (req, res) => {
    const pagination = parsePagination(req.query);
    const { status } = req.query;
    const { items, total } = await adminService.listDonations({ status }, pagination);
    return sendSuccess(res, {
      data: items,
      meta: buildPaginationMeta({ ...pagination, total }),
      message: 'Donations retrieved',
    });
  }),

  adjustPoints: asyncHandler(async (req, res) => {
    const result = await adminService.adjustPoints(req.user.id, req.body, req.ip);
    return sendSuccess(res, { data: result, message: 'Points adjusted' });
  }),

  getStats: asyncHandler(async (_req, res) => {
    const stats = await adminService.getStats();
    return sendSuccess(res, { data: stats, message: 'Platform stats retrieved' });
  }),

  listReports: asyncHandler(async (req, res) => {
    const pagination = parsePagination(req.query);
    const { status } = req.query;
    const { items, total } = await adminService.listReports({ status }, pagination);
    return sendSuccess(res, {
      data: items,
      meta: buildPaginationMeta({ ...pagination, total }),
      message: 'Reports retrieved',
    });
  }),

  resolveReport: asyncHandler(async (req, res) => {
    const updated = await adminService.resolveReport(
      req.user.id,
      req.params.id,
      req.body,
      req.ip
    );
    return sendSuccess(res, { data: updated, message: 'Report updated' });
  }),

  getSettings: asyncHandler(async (_req, res) => {
    const settings = await adminService.getSettings();
    return sendSuccess(res, { data: settings, message: 'Settings retrieved' });
  }),

  updateSettings: asyncHandler(async (req, res) => {
    const settings = await adminService.updateSettings(req.user.id, req.body, req.ip);
    return sendSuccess(res, { data: settings, message: 'Settings updated' });
  }),

  listAuditLogs: asyncHandler(async (req, res) => {
    const pagination = parsePagination(req.query);
    const { actorId, entityType } = req.query;
    const { items, total } = await adminService.listAuditLogs(
      { actorId, entityType },
      pagination
    );
    return sendSuccess(res, {
      data: items,
      meta: buildPaginationMeta({ ...pagination, total }),
      message: 'Audit logs retrieved',
    });
  }),
};

