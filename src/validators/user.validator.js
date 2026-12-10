import { z } from 'zod';
import { BLOOD_GROUPS } from '../utils/bloodCompatibility.js';

export const updateMeSchema = {
  body: z.object({
    name: z.string().min(2).max(120).optional(),
    phone: z.string().min(7).max(30).optional(),
    dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'dob must be YYYY-MM-DD').optional(),
    gender: z.enum(['male', 'female', 'other']).optional(),
    bloodGroup: z.enum(BLOOD_GROUPS).optional(),
    city: z.string().max(120).optional(),
  }),
};

export const updateLocationSchema = {
  body: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    city: z.string().max(120).optional(),
  }),
};

export const updateAvailabilitySchema = {
  body: z.object({
    isAvailable: z.boolean(),
  }),
};

export const registerDeviceTokenSchema = {
  body: z.object({
    token: z.string().min(10).max(512),
    platform: z.enum(['ios', 'android', 'web']).default('android'),
  }),
};

export const uuidParamSchema = (paramName = 'id') => ({
  params: z.object({
    [paramName]: z.string().uuid(),
  }),
});

