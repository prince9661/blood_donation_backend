import { Router } from 'express';
import { adminController } from '../controllers/admin.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  adjustPointsSchema,
  resolveReportSchema,
  updateRequestStatusAdminSchema,
  updateSettingsSchema,
  updateUserStatusSchema,
  verifyHospitalSchema,
} from '../validators/admin.validator.js';
import { uuidParamSchema } from '../validators/user.validator.js';

const router = Router();

router.use(authenticate, authorize('admin'));

/**
 * @openapi
 * /admin/users:
 *   get:
 *     tags: [Admin]
 *     summary: List all users
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Users list
 */
router.get('/users', adminController.listUsers);

/**
 * @openapi
 * /admin/users/{id}:
 *   get:
 *     tags: [Admin]
 *     summary: Get user detail
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: User detail
 */
router.get('/users/:id', validate(uuidParamSchema('id')), adminController.getUserDetail);

/**
 * @openapi
 * /admin/users/{id}/status:
 *   patch:
 *     tags: [Admin]
 *     summary: Suspend, ban, or activate a user
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: User status updated
 */
router.patch('/users/:id/status', validate(updateUserStatusSchema), adminController.updateUserStatus);

/**
 * @openapi
 * /admin/hospitals:
 *   get:
 *     tags: [Admin]
 *     summary: List all hospitals
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Hospitals list
 */
router.get('/hospitals', adminController.listHospitals);

/**
 * @openapi
 * /admin/hospitals/{id}/verification:
 *   patch:
 *     tags: [Admin]
 *     summary: Approve or reject a hospital registration
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Verification updated
 */
router.patch(
  '/hospitals/:id/verification',
  validate(verifyHospitalSchema),
  adminController.verifyHospital
);

/**
 * @openapi
 * /admin/blood-requests:
 *   get:
 *     tags: [Admin]
 *     summary: View all blood requests
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Blood requests list
 */
router.get('/blood-requests', adminController.listBloodRequests);

/**
 * @openapi
 * /admin/blood-requests/{id}/status:
 *   patch:
 *     tags: [Admin]
 *     summary: Update blood request status
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Status updated
 */
router.patch(
  '/blood-requests/:id/status',
  validate(updateRequestStatusAdminSchema),
  adminController.updateBloodRequestStatus
);

/**
 * @openapi
 * /admin/donations:
 *   get:
 *     tags: [Admin]
 *     summary: View all donations
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Donations list
 */
router.get('/donations', adminController.listDonations);

/**
 * @openapi
 * /admin/points/adjust:
 *   post:
 *     tags: [Admin]
 *     summary: Manually adjust donor points
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Points adjusted
 */
router.post('/points/adjust', validate(adjustPointsSchema), adminController.adjustPoints);

/**
 * @openapi
 * /admin/stats:
 *   get:
 *     tags: [Admin]
 *     summary: Get platform statistics
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Platform stats
 */
router.get('/stats', adminController.getStats);

/**
 * @openapi
 * /admin/reports:
 *   get:
 *     tags: [Admin]
 *     summary: List submitted abuse/fake request reports
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Reports list
 */
router.get('/reports', adminController.listReports);

/**
 * @openapi
 * /admin/reports/{id}:
 *   patch:
 *     tags: [Admin]
 *     summary: Resolve or dismiss a report
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Report updated
 */
router.patch('/reports/:id', validate(resolveReportSchema), adminController.resolveReport);

/**
 * @openapi
 * /admin/settings:
 *   get:
 *     tags: [Admin]
 *     summary: Read configurable platform settings
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Settings list
 */
router.get('/settings', adminController.getSettings);

/**
 * @openapi
 * /admin/settings:
 *   patch:
 *     tags: [Admin]
 *     summary: Update platform settings
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Settings updated
 */
router.patch('/settings', validate(updateSettingsSchema), adminController.updateSettings);

/**
 * @openapi
 * /admin/audit-logs:
 *   get:
 *     tags: [Admin]
 *     summary: List admin audit logs
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Audit logs list
 */
router.get('/audit-logs', adminController.listAuditLogs);

export default router;

