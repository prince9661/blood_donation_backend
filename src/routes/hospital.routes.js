import { Router } from 'express';
import { hospitalController } from '../controllers/hospital.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { authLimiter } from '../middlewares/rateLimiter.js';
import { validate } from '../middlewares/validate.js';
import {
  nearbyHospitalsSchema,
  registerHospitalSchema,
  updateHospitalSchema,
  updateInventorySchema,
} from '../validators/hospital.validator.js';
import { uuidParamSchema } from '../validators/user.validator.js';

const router = Router();

/**
 * @openapi
 * /hospitals/register:
 *   post:
 *     tags: [Hospitals]
 *     summary: Register a hospital account (pending admin verification)
 *     responses:
 *       201:
 *         description: Hospital registered
 */
router.post(
  '/register',
  authLimiter,
  validate(registerHospitalSchema),
  hospitalController.register
);

router.use(authenticate);

/**
 * @openapi
 * /hospitals:
 *   get:
 *     tags: [Hospitals]
 *     summary: List verified hospitals
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Hospitals list
 */
router.get('/', hospitalController.list);

/**
 * @openapi
 * /hospitals/nearby:
 *   get:
 *     tags: [Hospitals]
 *     summary: Find verified hospitals near coordinates
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Nearby hospitals
 */
router.get('/nearby', validate(nearbyHospitalsSchema), hospitalController.nearby);

/**
 * @openapi
 * /hospitals/me:
 *   patch:
 *     tags: [Hospitals]
 *     summary: Update authenticated hospital profile
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Hospital updated
 */
router.patch('/me', authorize('hospital'), validate(updateHospitalSchema), hospitalController.updateMe);

/**
 * @openapi
 * /hospitals/me/inventory:
 *   get:
 *     tags: [Hospitals]
 *     summary: Get own hospital blood inventory
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Inventory list
 */
router.get('/me/inventory', authorize('hospital'), hospitalController.getMyInventory);

/**
 * @openapi
 * /hospitals/me/inventory/{bloodGroup}:
 *   put:
 *     tags: [Hospitals]
 *     summary: Update blood units for a blood group
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Inventory updated
 */
router.put(
  '/me/inventory/:bloodGroup',
  authorize('hospital'),
  validate(updateInventorySchema),
  hospitalController.updateMyInventory
);

/**
 * @openapi
 * /hospitals/me/requests:
 *   get:
 *     tags: [Hospitals]
 *     summary: List blood requests routed to this hospital
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Routed requests
 */
router.get('/me/requests', authorize('hospital'), hospitalController.getMyRequests);

/**
 * @openapi
 * /hospitals/me/requests/{id}/accept:
 *   post:
 *     tags: [Hospitals]
 *     summary: Accept and fulfil a routed blood request from hospital stock
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Request fulfilled from stock
 */
router.post(
  '/me/requests/:id/accept',
  authorize('hospital'),
  validate(uuidParamSchema('id')),
  hospitalController.acceptRequest
);

/**
 * @openapi
 * /hospitals/me/donations:
 *   get:
 *     tags: [Hospitals]
 *     summary: List donations handled by this hospital
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Hospital donations
 */
router.get('/me/donations', authorize('hospital'), hospitalController.getMyDonations);

/**
 * @openapi
 * /hospitals/{id}:
 *   get:
 *     tags: [Hospitals]
 *     summary: Get hospital detail
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Hospital detail
 */
router.get('/:id', validate(uuidParamSchema('id')), hospitalController.getById);

export default router;

