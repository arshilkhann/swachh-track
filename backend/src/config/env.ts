import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z
    .string()
    .min(1)
    .default('postgresql://postgres:postgres@localhost:5432/swachh_track?schema=public'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16, 'JWT_ACCESS_SECRET must be at least 16 characters')
    .default('dev-only-insecure-secret-change-in-prod'),
  JWT_ACCESS_EXPIRES_IN: z.string().min(2).default('15m'),
  JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().positive().default(7),
  BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(14).default(12),
  CORS_ORIGINS: z.string().default('http://localhost:3000,http://127.0.0.1:3000'),
  FRONTEND_URL: z.string().url().optional(),
  TRUST_PROXY_HOPS: z.coerce.number().int().nonnegative().default(0),
  UPLOAD_STORAGE: z.enum(['local', 'database']).default('local'),
  UPLOAD_STORAGE_DIR: z.string().default('./storage/evidence'),
  MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(5 * 1024 * 1024),
  DEFAULT_TENANT_SLUG: z.string().min(2).default('nmc-nashik'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  RATE_LIMIT_AUTH_MAX: z.coerce.number().int().positive().default(20),
  RATE_LIMIT_API_MAX: z.coerce.number().int().positive().default(300),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const envData = parsed.data;

if (envData.NODE_ENV === 'production') {
  if (
    envData.JWT_ACCESS_SECRET === 'dev-only-insecure-secret-change-in-prod' ||
    envData.JWT_ACCESS_SECRET.length < 32
  ) {
    console.error('FATAL: Production requires a strong JWT_ACCESS_SECRET (>= 32 chars).');
    process.exit(1);
  }
  if (!process.env.DATABASE_URL) {
    console.error('FATAL: Production requires DATABASE_URL.');
    process.exit(1);
  }
}

export const env = {
  ...envData,
  corsOriginList: (envData.FRONTEND_URL ? new URL(envData.FRONTEND_URL).origin : envData.CORS_ORIGINS).split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  resolvedStorageDir: path.resolve(process.cwd(), envData.UPLOAD_STORAGE_DIR),
};
