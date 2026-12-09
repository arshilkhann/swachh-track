import { z } from 'zod';

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    email: z.string().trim().email('Valid email is required').max(160).transform((v) => v.toLowerCase()),
    phone: z
      .string()
      .trim()
      .refine((v) => v.replace(/\D/g, '').length >= 10 && v.replace(/\D/g, '').length <= 15, {
        message: 'Valid 10-to-15 digit phone number is required',
      }),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    scope: z.string().trim().min(2).max(120).optional(),
    tenantSlug: z.string().trim().min(2).max(64).optional(),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().email('Valid email is required').max(160).transform((v) => v.toLowerCase()),
    password: z.string().min(1, 'Password is required').max(128),
    tenantSlug: z.string().trim().min(2).max(64).optional(),
  })
  .strict();

export const refreshSchema = z
  .object({
    refreshToken: z.string().trim().min(16, 'Refresh token is required').max(512),
  })
  .strict();

export const logoutSchema = z
  .object({
    refreshToken: z.string().trim().min(16).max(512).optional(),
  })
  .strict();
