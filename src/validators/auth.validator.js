import { z } from 'zod';
import { BLOOD_GROUPS } from '../utils/bloodCompatibility.js';

const bloodGroupEnum = z.enum(BLOOD_GROUPS);

export const registerSchema = {
  body: z.object({
    email: z.string().email(),
    password: z.string().min(8).max(128),
    name: z.string().min(2).max(120),
    phone: z.string().min(7).max(30).optional(),
    dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'dob must be YYYY-MM-DD').optional(),
    gender: z.enum(['male', 'female', 'other']).optional(),
    bloodGroup: bloodGroupEnum,
    role: z.enum(['user', 'hospital']).default('user'),
    city: z.string().max(120).optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
  }),
};

export const loginSchema = {
  body: z.object({
    email: z.string().email(),
    password: z.string().min(1),
  }),
};

export const refreshTokenSchema = {
  body: z.object({
    refreshToken: z.string().min(1),
  }),
};

export const logoutSchema = {
  body: z.object({
    refreshToken: z.string().min(1).optional(),
  }),
};

export const verifyEmailSchema = {
  body: z.object({
    token: z.string().min(1),
  }),
};

export const resendVerificationSchema = {
  body: z.object({
    email: z.string().email(),
  }),
};

export const forgotPasswordSchema = {
  body: z.object({
    email: z.string().email(),
  }),
};

export const resetPasswordSchema = {
  body: z.object({
    token: z.string().min(1),
    newPassword: z.string().min(8).max(128),
  }),
};

export const changePasswordSchema = {
  body: z.object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8).max(128),
  }),
};

