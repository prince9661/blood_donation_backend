import { Router } from 'express';
import { userController } from '../controllers/user.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  registerDeviceTokenSchema,
  updateAvailabilitySchema,
  updateLocationSchema,
  updateMeSchema,
  uuidParamSchema,
} from '../validators/user.validator.js';

const router = Router();

router.use(authenticate);

/**
 * @openapi
 * /users/me:
 *   get:
 *     tags: [Users]
 *     summary: Get own profile
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Own profile
 */
router.get('/me', userController.getMe);

/**
 * @openapi
 * /users/me:
 *   patch:
 *     tags: [Users]
 *     summary: Update own profile
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Updated profile
 */
router.patch('/me', validate(updateMeSchema), userController.updateMe);

/**
 * @openapi
 * /users/me:
 *   delete:
 *     tags: [Users]
 *     summary: Delete own account
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Account deleted
 */
router.delete('/me', userController.deleteMe);

/**
 * @openapi
 * /users/me/location:
 *   put:
 *     tags: [Users]
 *     summary: Update donor geo location
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Location updated
 */
router.put('/me/location', authorize('user'), validate(updateLocationSchema), userController.updateLocation);

/**
 * @openapi
 * /users/me/availability:
 *   patch:
 *     tags: [Users]
 *     summary: Toggle donor availability
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Availability updated
 */
router.patch(
  '/me/availability',
  authorize('user'),
  validate(updateAvailabilitySchema),
  userController.updateAvailability
);

/**
 * @openapi
 * /users/me/device-tokens:
 *   post:
 *     tags: [Users]
 *     summary: Register FCM device token
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       201:
 *         description: Device token registered
 */
router.post('/me/device-tokens', validate(registerDeviceTokenSchema), userController.registerDeviceToken);

/**
 * @openapi
 * /users/me/device-tokens/{tokenId}:
 *   delete:
 *     tags: [Users]
 *     summary: Remove FCM device token
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Device token removed
 */
router.delete(
  '/me/device-tokens/:tokenId',
  validate(uuidParamSchema('tokenId')),
  userController.removeDeviceToken
);

/**
 * @openapi
 * /users/me/eligibility:
 *   get:
 *     tags: [Users]
 *     summary: Check donor eligibility and next eligible date
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Eligibility result
 */
router.get('/me/eligibility', authorize('user'), userController.checkEligibility);

/**
 * @openapi
 * /users/me/donations:
 *   get:
 *     tags: [Users]
 *     summary: Get own donation history
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Donation history
 */
router.get('/me/donations', authorize('user'), userController.getMyDonations);

/**
 * @openapi
 * /users/me/points:
 *   get:
 *     tags: [Users]
 *     summary: Get own points balance and ledger
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Points balance and ledger
 */
router.get('/me/points', authorize('user'), userController.getMyPoints);

/**
 * @openapi
 * /users/me/badges:
 *   get:
 *     tags: [Users]
 *     summary: Get own earned badges
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: User badges
 */
router.get('/me/badges', authorize('user'), userController.getMyBadges);

export default router;

