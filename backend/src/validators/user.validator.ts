import { UserRole } from '@prisma/client';
import { z } from 'zod';

export const updateMyProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    phone: z
      .string()
      .trim()
      .refine((v) => v === '' || (v.replace(/\D/g, '').length >= 10 && v.replace(/\D/g, '').length <= 15), {
        message: 'Phone number must contain 10 to 15 digits',
      })
      .optional(),
    scope: z.string().trim().min(2).max(120).optional(),
    password: z.string().min(8, 'New password must be at least 8 characters').max(128).optional(),
  })
  .strict();

export const createStaffUserSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(160).transform((v) => v.toLowerCase()),
    phone: z
      .string()
      .trim()
      .refine((v) => v.replace(/\D/g, '').length >= 10 && v.replace(/\D/g, '').length <= 15, {
        message: 'Phone number must contain 10 to 15 digits',
      })
      .optional(),
    password: z.string().min(8).max(128).optional(),
    role: z.enum([UserRole.DRIVER, UserRole.SUPERVISOR, UserRole.ADMIN]),
    scope: z.string().trim().min(2).max(120),
    vehicleNumber: z.string().trim().min(4).max(24).optional(),
  })
  .strict();

export const updateUserRoleSchema = z
  .object({
    role: z.enum([UserRole.CITIZEN, UserRole.DRIVER, UserRole.SUPERVISOR, UserRole.ADMIN]),
    scope: z.string().trim().min(2).max(120),
    vehicleNumber: z.string().trim().min(4).max(24).optional().nullable(),
    reason: z.string().trim().min(3).max(300).optional(),
  })
  .strict();

export const updateUserStatusSchema = z
  .object({
    status: z.enum(['ACTIVE', 'INACTIVE']),
    reason: z.string().trim().min(3).max(300).optional(),
  })
  .strict();

export const userIdParamsSchema = z.object({
  id: z.string().uuid('Invalid user ID'),
});
