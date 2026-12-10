import { donationService } from '../services/donation.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const donationController = {
  record: asyncHandler(async (req, res) => {
    const donation = await donationService.recordDonation(req.user.id, req.body);
    return sendSuccess(res, {
      statusCode: 201,
      data: donation,
      message: 'Donation recorded and awaiting confirmation',
    });
  }),

  confirm: asyncHandler(async (req, res) => {
    const result = await donationService.confirmDonation(req.user.id, req.params.id);
    return sendSuccess(res, {
      data: result,
      message: 'Donation confirmed and points awarded',
    });
  }),

  reject: asyncHandler(async (req, res) => {
    const donation = await donationService.rejectDonation(
      req.user.id,
      req.params.id,
      req.body.reason
    );
    return sendSuccess(res, {
      data: donation,
      message: 'Donation rejected',
    });
  }),

  getById: asyncHandler(async (req, res) => {
    const donation = await donationService.getById(req.params.id, req.user);
    return sendSuccess(res, { data: donation, message: 'Donation details retrieved' });
  }),
};

