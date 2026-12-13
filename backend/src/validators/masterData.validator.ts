import { NMC_DIVISIONS } from '../constants';
import { WasteType } from '@prisma/client';
import { z } from 'zod';

export const idParamsSchema = z.object({
  id: z.string().uuid('Invalid resource ID'),
});

export const createWardSchema = z
  .object({
    code: z.string().trim().min(2).max(40),
    name: z.string().trim().min(2).max(100),
    zone: z.string().trim().min(2).max(60),
    areas: z.array(z.string().trim().min(2).max(100)).min(1, 'At least one area is required'),
  })
  .strict();

export const updateWardSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    zone: z.string().trim().min(2).max(60).optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
    areas: z.array(z.string().trim().min(2).max(100)).min(1).optional(),
  })
  .strict();

export const createCategorySchema = z
  .object({
    key: z
      .string()
      .trim()
      .min(2)
      .max(40)
      .regex(/^[a-z0-9_-]+$/i, 'Key must be alphanumeric with hyphens or underscores')
      .transform((v) => v.toLowerCase()),
    label: z.string().trim().min(2).max(120),
    defaultWasteType: z.nativeEnum(WasteType),
    description: z.string().trim().max(300).optional(),
  })
  .strict();

export const updateCategorySchema = z
  .object({
    label: z.string().trim().min(2).max(120).optional(),
    defaultWasteType: z.nativeEnum(WasteType).optional(),
    description: z.string().trim().max(300).optional().nullable(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  })
  .strict();

export const createVehicleSchema = z
  .object({
    registration: z
      .string()
      .trim()
      .min(4)
      .max(24)
      .regex(/^[A-Za-z0-9-]+$/, 'Vehicle registration must be alphanumeric with hyphens')
      .transform((v) => v.toUpperCase()),
    type: z.string().trim().min(2).max(80),
    zone: z.string().trim().min(2).max(60),
  })
  .strict();

export const updateVehicleStatusSchema = z
  .object({
    status: z.enum(['Active', 'Maintenance', 'Inactive', 'ACTIVE', 'MAINTENANCE', 'INACTIVE']),
  })
  .strict();

export const createScheduleSchema = z
  .object({
    wardArea: z.string().trim().min(2).max(160),
    division: z.enum(NMC_DIVISIONS),
    routeCode: z.string().trim().min(2).max(80),
    sourceRef: z.string().trim().min(3).max(250),
    streams: z.array(z.enum(['Wet', 'Dry', 'Sanitary', 'Special-care'])).min(1).max(4).transform(items => [...new Set(items)]),
    windowIst: z.string().trim().regex(/^(?:[01]\d|2[0-3]):[0-5]\d\s*[-–]\s*(?:[01]\d|2[0-3]):[0-5]\d$/, "Enter a 24-hour pickup window"),
    frequency: z.string().trim().min(2).max(120),
    vehicle: z.string().trim().min(4).max(24).transform((v) => v.toUpperCase()),
    effectiveFrom: z.string().datetime().optional(),
  })
  .strict();

export const updateScheduleStatusSchema = z
  .object({
    status: z.enum(['ACTIVE', 'INACTIVE']),
  })
  .strict();
