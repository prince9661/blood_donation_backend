import { hospitalService } from '../services/hospital.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

export const hospitalController = {
  register: asyncHandler(async (req, res) => {
    const hospital = await hospitalService.register(req.body);
    return sendSuccess(res, {
      statusCode: 201,
      data: hospital,
      message: 'Hospital registered and pending admin approval',
    });
  }),

  list: asyncHandler(async (req, res) => {
    const pagination = parsePagination(req.query);
    const { items, total } = await hospitalService.list({ city: req.query.city }, pagination);
    return sendSuccess(res, {
      data: items,
      meta: buildPaginationMeta({ ...pagination, total }),
      message: 'Hospitals retrieved',
    });
  }),

  nearby: asyncHandler(async (req, res) => {
    const pagination = parsePagination(req.query);
    const { items, total } = await hospitalService.nearby(req.query, pagination);
    return sendSuccess(res, {
      data: items,
      meta: buildPaginationMeta({ ...pagination, total }),
      message: 'Nearby hospitals retrieved',
    });
  }),

  getById: asyncHandler(async (req, res) => {
    const hospital = await hospitalService.getById(req.params.id);
    return sendSuccess(res, { data: hospital, message: 'Hospital details retrieved' });
  }),

  updateMe: asyncHandler(async (req, res) => {
    const hospital = await hospitalService.updateMe(req.user.id, req.body);
    return sendSuccess(res, { data: hospital, message: 'Hospital profile updated' });
  }),

  getMyInventory: asyncHandler(async (req, res) => {
    const inventory = await hospitalService.getMyInventory(req.user.id);
    return sendSuccess(res, { data: inventory, message: 'Hospital inventory retrieved' });
  }),

  updateMyInventory: asyncHandler(async (req, res) => {
    const updated = await hospitalService.updateMyInventory(
      req.user.id,
      req.params.bloodGroup,
      req.body.unitsAvailable
    );
    return sendSuccess(res, { data: updated, message: 'Inventory updated' });
  }),

  getMyRequests: asyncHandler(async (req, res) => {
    const pagination = parsePagination(req.query);
    const { items, total } = await hospitalService.getMyRequests(req.user.id, pagination);
    return sendSuccess(res, {
      data: items,
      meta: buildPaginationMeta({ ...pagination, total }),
      message: 'Routed blood requests retrieved',
    });
  }),

  acceptRequest: asyncHandler(async (req, res) => {
    const updated = await hospitalService.acceptRequestFromStock(req.user.id, req.params.id);
    return sendSuccess(res, {
      data: updated,
      message: 'Request fulfilled from hospital inventory',
    });
  }),

  getMyDonations: asyncHandler(async (req, res) => {
    const pagination = parsePagination(req.query);
    const { items, total } = await hospitalService.getMyDonations(req.user.id, pagination);
    return sendSuccess(res, {
      data: items,
      meta: buildPaginationMeta({ ...pagination, total }),
      message: 'Hospital donations retrieved',
    });
  }),
};

