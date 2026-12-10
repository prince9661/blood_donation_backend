import { z } from 'zod';
import { BLOOD_GROUPS } from '../utils/bloodCompatibility.js';

export const registerHospitalSchema = {
  body: z.object({
    email: z.string().email(),
    password: z.string().min(8).max(128),
    name: z.string().min(2).max(200),
    phone: z.string().min(7).max(30).optional(),
    address: z.string().max(500).optional(),
    city: z.string().max(120).optional(),
    licenseNumber: z.string().min(3).max(100),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
  }),
};

export const updateHospitalSchema = {
  body: z.object({
    name: z.string().min(2).max(200).optional(),
    phone: z.string().min(7).max(30).optional(),
    address: z.string().max(500).optional(),
    city: z.string().max(120).optional(),
    licenseNumber: z.string().min(3).max(100).optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
  }),
};

export const nearbyHospitalsSchema = {
  query: z.object({
    lat: z.coerce.number().min(-90).max(90),
    lng: z.coerce.number().min(-180).max(180),
    radiusKm: z.coerce.number().min(1).max(100).default(25),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};

export const updateInventorySchema = {
  params: z.object({
    bloodGroup: z.enum(BLOOD_GROUPS),
  }),
  body: z.object({
    unitsAvailable: z.coerce.number().int().min(0).max(10000),
  }),
};

