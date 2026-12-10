import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  APP_NAME: z.string().min(1).default('blood-donation-api'),
  API_PREFIX: z.string().startsWith('/').default('/api/v1'),
  CORS_ORIGIN: z.string().default('*'),

  DB_HOST: z.string().default('localhost'),
  DB_PORT: z.coerce.number().int().positive().default(5432),
  DB_NAME: z.string().min(1).default('blood_donation'),
  DB_TEST_NAME: z.string().min(1).default('blood_donation_test'),
  DB_USER: z.string().min(1).default('postgres'),
  DB_PASSWORD: z.string().default(''),
  DATABASE_URL: z.string().optional().default(''),
  TEST_DATABASE_URL: z.string().optional().default(''),

  JWT_ACCESS_SECRET: z.string().min(16).default('change-me-access-secret-min-32-chars-long'),
  JWT_REFRESH_SECRET: z.string().min(16).default('change-me-refresh-secret-min-32-chars-long'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().positive().default(7),

  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z
    .string()
    .optional()
    .default('false')
    .transform((v) => v === 'true'),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  EMAIL_FROM: z.string().default('noreply@blooddonation.local'),
  APP_BASE_URL: z.string().default('http://localhost:8000'),

  FIREBASE_SERVICE_ACCOUNT_PATH: z.string().optional().default(''),
  FIREBASE_SERVICE_ACCOUNT_JSON: z.string().optional().default(''),

  PGBOSS_SCHEMA: z.string().default('pgboss'),
  PGBOSS_ENABLED: z
    .string()
    .optional()
    .default('true')
    .transform((v) => v !== 'false'),

  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(200),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),

  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const data = parsed.data;

const buildPgUrl = (dbName) => {
  const auth = data.DB_PASSWORD
    ? `${encodeURIComponent(data.DB_USER)}:${encodeURIComponent(data.DB_PASSWORD)}`
    : encodeURIComponent(data.DB_USER);
  return `postgresql://${auth}@${data.DB_HOST}:${data.DB_PORT}/${dbName}`;
};

const devUrl = data.DATABASE_URL || buildPgUrl(data.DB_NAME);
const testUrl = data.TEST_DATABASE_URL || buildPgUrl(data.DB_TEST_NAME);

export const env = {
  ...data,
  DATABASE_URL: data.NODE_ENV === 'test' ? testUrl : devUrl,
  DEV_DATABASE_URL: devUrl,
  TEST_DATABASE_URL: testUrl,
};
