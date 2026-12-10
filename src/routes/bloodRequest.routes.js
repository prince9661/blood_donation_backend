import { Router } from 'express';
import { bloodRequestController } from '../controllers/bloodRequest.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  createBloodRequestSchema,
  listBloodRequestsSchema,
  nearbyBloodRequestsSchema,
  reportRequestSchema,
  respondBloodRequestSchema,
  updateBloodRequestSchema,
  withdrawResponseSchema,
} from '../validators/bloodRequest.validator.js';
import { uuidParamSchema } from '../validators/user.validator.js';

const router = Router();

router.use(authenticate);

/**
 * @openapi
 * /blood-requests:
 *   post:
 *     tags: [Blood Requests]
 *     summary: Create a blood request and trigger escalation
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       201:
 *         description: Blood request created
 */
router.post(
  '/',
  authorize('user', 'hospital'),
  validate(createBloodRequestSchema),
  bloodRequestController.create
);

/**
 * @openapi
 * /blood-requests:
 *   get:
 *     tags: [Blood Requests]
 *     summary: List blood requests with filters and pagination
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Paginated blood requests
 */
router.get('/', validate(listBloodRequestsSchema), bloodRequestController.list);

/**
 * @openapi
 * /blood-requests/mine:
 *   get:
 *     tags: [Blood Requests]
 *     summary: List blood requests created by the current user
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: User's blood requests
 */
router.get('/mine', validate(listBloodRequestsSchema), bloodRequestController.listMine);

/**
 * @openapi
 * /blood-requests/nearby:
 *   get:
 *     tags: [Blood Requests]
 *     summary: List nearby open compatible blood requests
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Nearby compatible requests
 */
router.get(
  '/nearby',
  authorize('user'),
  validate(nearbyBloodRequestsSchema),
  bloodRequestController.listNearby
);

/**
 * @openapi
 * /blood-requests/{id}:
 *   get:
 *     tags: [Blood Requests]
 *     summary: Get blood request detail (hides exact location/phone until accepted)
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Request detail
 */
router.get('/:id', validate(uuidParamSchema('id')), bloodRequestController.getById);

/**
 * @openapi
 * /blood-requests/{id}:
 *   patch:
 *     tags: [Blood Requests]
 *     summary: Update an open blood request
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Request updated
 */
router.patch('/:id', validate(updateBloodRequestSchema), bloodRequestController.update);

/**
 * @openapi
 * /blood-requests/{id}/cancel:
 *   post:
 *     tags: [Blood Requests]
 *     summary: Cancel an open blood request
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Request cancelled
 */
router.post('/:id/cancel', validate(uuidParamSchema('id')), bloodRequestController.cancel);

/**
 * @openapi
 * /blood-requests/{id}/fulfil:
 *   post:
 *     tags: [Blood Requests]
 *     summary: Mark a blood request as fulfilled
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Request fulfilled
 */
router.post('/:id/fulfil', validate(uuidParamSchema('id')), bloodRequestController.fulfil);

/**
 * @openapi
 * /blood-requests/{id}/escalate:
 *   post:
 *     tags: [Blood Requests]
 *     summary: Manually escalate blood request to the next radius stage
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Escalated
 */
router.post('/:id/escalate', validate(uuidParamSchema('id')), bloodRequestController.manualEscalate);

/**
 * @openapi
 * /blood-requests/{id}/responses:
 *   post:
 *     tags: [Donor Responses]
 *     summary: Accept or decline a blood request
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       201:
 *         description: Response recorded
 */
router.post(
  '/:id/responses',
  authorize('user'),
  validate(respondBloodRequestSchema),
  bloodRequestController.respond
);

/**
 * @openapi
 * /blood-requests/{id}/responses:
 *   get:
 *     tags: [Donor Responses]
 *     summary: List donor responses for a request
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Responses list
 */
router.get('/:id/responses', validate(uuidParamSchema('id')), bloodRequestController.listResponses);

/**
 * @openapi
 * /blood-requests/{id}/responses/{responseId}:
 *   patch:
 *     tags: [Donor Responses]
 *     summary: Withdraw donor response
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Response withdrawn
 */
router.patch(
  '/:id/responses/:responseId',
  authorize('user'),
  validate(withdrawResponseSchema),
  bloodRequestController.withdrawResponse
);

/**
 * @openapi
 * /blood-requests/{id}/reports:
 *   post:
 *     tags: [Blood Requests]
 *     summary: Report an abusive or fake blood request
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       201:
 *         description: Report submitted
 */
router.post('/:id/reports', validate(reportRequestSchema), bloodRequestController.report);

export default router;

