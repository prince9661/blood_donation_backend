import { Router } from 'express';
import { pointsController } from '../controllers/points.controller.js';
import { authenticate } from '../middlewares/auth.js';

const router = Router();

router.use(authenticate);

/**
 * @openapi
 * /leaderboard:
 *   get:
 *     tags: [Gamification]
 *     summary: Get donor points leaderboard
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Leaderboard list
 */
router.get('/leaderboard', pointsController.leaderboard);

/**
 * @openapi
 * /badges:
 *   get:
 *     tags: [Gamification]
 *     summary: List all available platform badges
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Badges list
 */
router.get('/badges', pointsController.badges);

export default router;

