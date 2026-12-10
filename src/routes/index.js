import { Router } from 'express';
import adminRoutes from './admin.routes.js';
import authRoutes from './auth.routes.js';
import bloodRequestRoutes from './bloodRequest.routes.js';
import donationRoutes from './donation.routes.js';
import healthRoutes from './health.routes.js';
import hospitalRoutes from './hospital.routes.js';
import metaRoutes from './meta.routes.js';
import notificationRoutes from './notification.routes.js';
import pointsRoutes from './points.routes.js';
import userRoutes from './user.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/meta', metaRoutes);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/blood-requests', bloodRequestRoutes);
router.use('/hospitals', hospitalRoutes);
router.use('/donations', donationRoutes);
router.use('/notifications', notificationRoutes);
router.use('/', pointsRoutes);
router.use('/admin', adminRoutes);

export default router;
