import { z } from 'zod';
import { BLOOD_GROUPS } from '../utils/bloodCompatibility.js';

export const createBloodRequestSchema = {
  body: z.object({
    patientName: z.string().min(2).max(120),
    bloodGroup: z.enum(BLOOD_GROUPS),
    unitsNeeded: z.coerce.number().int().min(1).max(20).default(1),
    urgency: z.enum(['normal', 'urgent', 'critical']).default('normal'),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    address: z.string().max(500).optional(),
    city: z.string().max(120).optional(),
    contactPhone: z.string().min(7).max(30).optional(),
    hospitalId: z.string().uuid().optional(),
    note: z.string().max(1000).optional(),
    expiresAt: z.string().datetime().optional(),
  }),
};

export const updateBloodRequestSchema = {
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    patientName: z.string().min(2).max(120).optional(),
    unitsNeeded: z.coerce.number().int().min(1).max(20).optional(),
    urgency: z.enum(['normal', 'urgent', 'critical']).optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    address: z.string().max(500).optional(),
    city: z.string().max(120).optional(),
    contactPhone: z.string().min(7).max(30).optional(),
    note: z.string().max(1000).optional(),
    expiresAt: z.string().datetime().optional(),
  }),
};

export const listBloodRequestsSchema = {
  query: z.object({
    status: z.enum(['open', 'fulfilled', 'cancelled', 'expired']).optional(),
    bloodGroup: z.enum(BLOOD_GROUPS).optional(),
    urgency: z.enum(['normal', 'urgent', 'critical']).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};

export const nearbyBloodRequestsSchema = {
  query: z.object({
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    radiusKm: z.coerce.number().min(1).max(100).default(15),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};

export const respondBloodRequestSchema = {
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    status: z.enum(['accepted', 'declined']),
    note: z.string().max(500).optional(),
  }),
};

export const withdrawResponseSchema = {
  params: z.object({
    id: z.string().uuid(),
    responseId: z.string().uuid(),
  }),
};

export const reportRequestSchema = {
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    reason: z.string().min(3).max(120),
    description: z.string().max(1000).optional(),
  }),
};

