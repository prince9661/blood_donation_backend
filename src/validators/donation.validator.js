import { z } from 'zod';
import { BLOOD_GROUPS } from '../utils/bloodCompatibility.js';

export const createDonationSchema = {
  body: z.object({
    requestId: z.string().uuid().optional(),
    donorId: z.string().uuid(),
    bloodGroup: z.enum(BLOOD_GROUPS).optional(),
    units: z.coerce.number().int().min(1).max(5).default(1),
  }),
};

export const rejectDonationSchema = {
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    reason: z.string().min(3).max(500),
  }),
};

