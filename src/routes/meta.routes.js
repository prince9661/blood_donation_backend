import { Router } from 'express';
import { sendSuccess } from '../utils/apiResponse.js';
import {
  BLOOD_GROUPS,
  DONOR_TO_RECIPIENT,
  RECIPIENT_TO_DONOR,
} from '../utils/bloodCompatibility.js';

const router = Router();

/**
 * @openapi
 * /meta/blood-groups:
 *   get:
 *     tags: [Meta]
 *     summary: List supported blood groups and compatibility matrix
 *     responses:
 *       200:
 *         description: Blood groups and compatibility matrix
 */
router.get('/blood-groups', (_req, res) => {
  return sendSuccess(res, {
    message: 'Supported blood groups and compatibility matrix',
    data: {
      bloodGroups: BLOOD_GROUPS,
      donorToRecipient: DONOR_TO_RECIPIENT,
      recipientToDonor: RECIPIENT_TO_DONOR,
    },
  });
});

export default router;
