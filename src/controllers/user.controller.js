import { userService } from '../services/user.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

export const userController = {
  getMe: asyncHandler(async (req, res) => {
    const user = await userService.getMe(req.user.id);
    return sendSuccess(res, { data: user, message: 'Profile retrieved' });
  }),

  updateMe: asyncHandler(async (req, res) => {
    const user = await userService.updateMe(req.user.id, req.body);
    return sendSuccess(res, { data: user, message: 'Profile updated' });
  }),

  deleteMe: asyncHandler(async (req, res) => {
    await userService.deleteMe(req.user.id);
    return sendSuccess(res, { message: 'Account deleted' });
  }),

  updateLocation: asyncHandler(async (req, res) => {
    const user = await userService.updateLocation(req.user.id, req.body);
    return sendSuccess(res, { data: user, message: 'Location updated' });
  }),

  updateAvailability: asyncHandler(async (req, res) => {
    const user = await userService.updateAvailability(req.user.id, req.body.isAvailable);
    return sendSuccess(res, { data: user, message: 'Availability updated' });
  }),

  registerDeviceToken: asyncHandler(async (req, res) => {
    const token = await userService.registerDeviceToken(req.user.id, req.body);
    return sendSuccess(res, { statusCode: 201, data: token, message: 'Device token registered' });
  }),

  removeDeviceToken: asyncHandler(async (req, res) => {
    await userService.removeDeviceToken(req.user.id, req.params.tokenId);
    return sendSuccess(res, { message: 'Device token removed' });
  }),

  checkEligibility: asyncHandler(async (req, res) => {
    const eligibility = await userService.checkEligibility(req.user.id);
    return sendSuccess(res, { data: eligibility, message: 'Eligibility evaluated' });
  }),

  getMyDonations: asyncHandler(async (req, res) => {
    const pagination = parsePagination(req.query);
    const { items, total } = await userService.getMyDonations(req.user.id, pagination);
    return sendSuccess(res, {
      data: items,
      meta: buildPaginationMeta({ ...pagination, total }),
      message: 'Donation history retrieved',
    });
  }),

  getMyPoints: asyncHandler(async (req, res) => {
    const pagination = parsePagination(req.query);
    const { balance, ledger } = await userService.getMyPoints(req.user.id, pagination);
    return sendSuccess(res, {
      data: { balance, ledger: ledger.items },
      meta: buildPaginationMeta({ ...pagination, total: ledger.total }),
      message: 'Points balance and ledger retrieved',
    });
  }),

  getMyBadges: asyncHandler(async (req, res) => {
    const badges = await userService.getMyBadges(req.user.id);
    return sendSuccess(res, { data: badges, message: 'Badges retrieved' });
  }),
};

