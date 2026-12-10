import { Router } from 'express';
import { donationController } from '../controllers/donation.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { createDonationSchema, rejectDonationSchema } from '../validators/donation.validator.js';
import { uuidParamSchema } from '../validators/user.validator.js';

const router = Router();

router.use(authenticate);

/**
 * @openapi
 * /donations:
 *   post:
 *     tags: [Donations]
 *     summary: Hospital records a donation
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       201:
 *         description: Donation recorded
 */
router.post('/', authorize('hospital'), validate(createDonationSchema), donationController.record);

/**
 * @openapi
 * /donations/{id}/confirm:
 *   post:
 *     tags: [Donations]
 *     summary: Hospital confirms donation and awards points in a DB transaction
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Donation confirmed
 */
router.post(
  '/:id/confirm',
  authorize('hospital'),
  validate(uuidParamSchema('id')),
  donationController.confirm
);

/**
 * @openapi
 * /donations/{id}/reject:
 *   post:
 *     tags: [Donations]
 *     summary: Hospital rejects a recorded donation
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Donation rejected
 */
router.post('/:id/reject', authorize('hospital'), validate(rejectDonationSchema), donationController.reject);

/**
 * @openapi
 * /donations/{id}:
 *   get:
 *     tags: [Donations]
 *     summary: Get donation details
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Donation details
 */
router.get('/:id', validate(uuidParamSchema('id')), donationController.getById);

export default router;

