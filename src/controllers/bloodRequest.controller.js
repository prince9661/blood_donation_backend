import { bloodRequestService } from '../services/bloodRequest.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

export const bloodRequestController = {
  create: asyncHandler(async (req, res) => {
    const created = await bloodRequestService.create(req.user.id, req.body);
    return sendSuccess(res, {
      statusCode: 201,
      data: created,
      message: 'Blood request created and escalation started',
    });
  }),

  list: asyncHandler(async (req, res) => {
    const pagination = parsePagination(req.query);
    const { status, bloodGroup, urgency } = req.query;
    const { items, total } = await bloodRequestService.list(
      { status, bloodGroup, urgency },
      pagination
    );
    return sendSuccess(res, {
      data: items,
      meta: buildPaginationMeta({ ...pagination, total }),
      message: 'Blood requests retrieved',
    });
  }),

  listMine: asyncHandler(async (req, res) => {
    const pagination = parsePagination(req.query);
    const { status, bloodGroup, urgency } = req.query;
    const { items, total } = await bloodRequestService.listMine(
      req.user.id,
      { status, bloodGroup, urgency },
      pagination
    );
    return sendSuccess(res, {
      data: items,
      meta: buildPaginationMeta({ ...pagination, total }),
      message: 'My blood requests retrieved',
    });
  }),

  listNearby: asyncHandler(async (req, res) => {
    const pagination = parsePagination(req.query);
    const { lat, lng, radiusKm } = req.query;
    const { items, total } = await bloodRequestService.listNearby(
      req.user.id,
      { lat, lng, radiusKm },
      pagination
    );
    return sendSuccess(res, {
      data: items,
      meta: buildPaginationMeta({ ...pagination, total }),
      message: 'Nearby compatible blood requests retrieved',
    });
  }),

  getById: asyncHandler(async (req, res) => {
    const request = await bloodRequestService.getById(req.params.id, req.user);
    return sendSuccess(res, { data: request, message: 'Blood request retrieved' });
  }),

  update: asyncHandler(async (req, res) => {
    const updated = await bloodRequestService.update(req.params.id, req.user, req.body);
    return sendSuccess(res, { data: updated, message: 'Blood request updated' });
  }),

  cancel: asyncHandler(async (req, res) => {
    const updated = await bloodRequestService.cancel(req.params.id, req.user);
    return sendSuccess(res, { data: updated, message: 'Blood request cancelled' });
  }),

  fulfil: asyncHandler(async (req, res) => {
    const updated = await bloodRequestService.fulfil(req.params.id, req.user);
    return sendSuccess(res, { data: updated, message: 'Blood request marked as fulfilled' });
  }),

  manualEscalate: asyncHandler(async (req, res) => {
    const result = await bloodRequestService.manualEscalate(req.params.id, req.user);
    return sendSuccess(res, { data: result, message: 'Blood request escalated to next stage' });
  }),

  respond: asyncHandler(async (req, res) => {
    const result = await bloodRequestService.respond(req.params.id, req.user.id, req.body);
    return sendSuccess(res, {
      statusCode: 201,
      data: result,
      message: `Response (${req.body.status}) recorded`,
    });
  }),

  listResponses: asyncHandler(async (req, res) => {
    const pagination = parsePagination(req.query);
    const { items, total } = await bloodRequestService.listResponses(
      req.params.id,
      req.user,
      pagination
    );
    return sendSuccess(res, {
      data: items,
      meta: buildPaginationMeta({ ...pagination, total }),
      message: 'Donor responses retrieved',
    });
  }),

  withdrawResponse: asyncHandler(async (req, res) => {
    const updated = await bloodRequestService.withdrawResponse(
      req.params.id,
      req.params.responseId,
      req.user.id
    );
    return sendSuccess(res, { data: updated, message: 'Response withdrawn' });
  }),

  report: asyncHandler(async (req, res) => {
    const report = await bloodRequestService.reportRequest(req.params.id, req.user.id, req.body);
    return sendSuccess(res, {
      statusCode: 201,
      data: report,
      message: 'Report submitted for review',
    });
  }),
};

