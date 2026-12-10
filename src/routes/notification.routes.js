import { Router } from 'express';
import { notificationController } from '../controllers/notification.controller.js';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { uuidParamSchema } from '../validators/user.validator.js';

const router = Router();

router.use(authenticate);

/**
 * @openapi
 * /notifications:
 *   get:
 *     tags: [Notifications]
 *     summary: List user's in-app notifications
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Notifications list
 */
router.get('/', notificationController.list);

/**
 * @openapi
 * /notifications/read-all:
 *   patch:
 *     tags: [Notifications]
 *     summary: Mark all notifications as read
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Marked all read
 */
router.patch('/read-all', notificationController.markAllRead);

/**
 * @openapi
 * /notifications/{id}/read:
 *   patch:
 *     tags: [Notifications]
 *     summary: Mark a notification as read
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Notification marked read
 */
router.patch('/:id/read', validate(uuidParamSchema('id')), notificationController.markRead);

/**
 * @openapi
 * /notifications/{id}:
 *   delete:
 *     tags: [Notifications]
 *     summary: Delete a notification
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Notification deleted
 */
router.delete('/:id', validate(uuidParamSchema('id')), notificationController.delete);

export default router;

