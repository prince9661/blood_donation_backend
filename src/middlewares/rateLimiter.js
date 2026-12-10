import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const buildLimiter = (windowMs, max, code, message) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => env.NODE_ENV === 'test',
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        error: {
          code,
          message,
          details: null,
        },
      });
    },
  });

export const generalLimiter = buildLimiter(
  env.RATE_LIMIT_WINDOW_MS,
  env.RATE_LIMIT_MAX,
  'RATE_LIMIT_EXCEEDED',
  'Too many requests, please try again later'
);

export const authLimiter = buildLimiter(
  env.AUTH_RATE_LIMIT_WINDOW_MS,
  env.AUTH_RATE_LIMIT_MAX,
  'AUTH_RATE_LIMIT_EXCEEDED',
  'Too many authentication attempts, please try again later'
);

