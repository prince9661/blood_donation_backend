import { z } from 'zod';

export const updateUserStatusSchema = {
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    status: z.enum(['active', 'suspended', 'banned']),
  }),
};

export const verifyHospitalSchema = {
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    status: z.enum(['approved', 'rejected']),
    rejectionReason: z.string().max(500).optional(),
  }),
};

export const updateRequestStatusAdminSchema = {
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    status: z.enum(['open', 'fulfilled', 'cancelled', 'expired']),
  }),
};

export const adjustPointsSchema = {
  body: z.object({
    userId: z.string().uuid(),
    points: z.coerce.number().int().refine((n) => n !== 0, 'Points must be non-zero'),
    reason: z.string().min(2).max(80).default('admin_adjustment'),
    description: z.string().max(500).optional(),
  }),
};

export const resolveReportSchema = {
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    status: z.enum(['resolved', 'dismissed']),
    resolutionNote: z.string().max(1000).optional(),
  }),
};

export const updateSettingsSchema = {
  body: z.object({
    escalation_radii_km: z.array(z.number().positive()).length(3).optional(),
    escalation_wait_seconds: z
      .object({
        normal: z.number().int().positive(),
        urgent: z.number().int().positive(),
        critical: z.number().int().positive(),
      })
      .optional(),
    donor_cooldown_days: z.number().int().min(1).max(365).optional(),
    donor_min_age: z.number().int().min(16).max(30).optional(),
    donor_max_age: z.number().int().min(40).max(80).optional(),
    points_per_donation: z.number().int().min(1).max(10000).optional(),
    critical_bonus_points: z.number().int().min(0).max(10000).optional(),
  }),
};

