import { ComplaintStatus, WasteType } from '@prisma/client';
import { z } from 'zod';

const optionalCoord = z
  .union([z.number(), z.string().trim()])
  .optional()
  .nullable()
  .transform((val) => {
    if (val === undefined || val === null || val === '') return undefined;
    const num = typeof val === 'number' ? val : Number(val);
    return num;
  });

export const createComplaintSchema = z
  .object({
    categoryKey: z.string().trim().min(2).max(40),
    categoryLabel: z.string().trim().min(2).max(120).optional(),
    wasteType: z.nativeEnum(WasteType),
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(160),
    description: z.string().trim().min(10, 'Description must be at least 10 characters').max(2000),
    wardId: z.string().uuid().optional(),
    areaId: z.string().uuid().optional(),
    ward: z.string().trim().min(2).max(120),
    area: z.string().trim().min(2).max(120),
    latitude: optionalCoord,
    longitude: optionalCoord,
    beforeEvidenceId: z.string().uuid().optional(),
    beforePhotoName: z.string().trim().max(200).optional(),
    beforePhotoMeta: z.string().trim().max(300).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const hasLat = data.latitude !== undefined;
    const hasLng = data.longitude !== undefined;
    if (hasLat !== hasLng) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['latitude'],
        message: 'Latitude and longitude must both be provided together or both omitted',
      });
      return;
    }
    if (hasLat && hasLng) {
      if (!Number.isFinite(data.latitude) || data.latitude! < -90 || data.latitude! > 90) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['latitude'],
          message: 'Latitude must be between -90 and 90',
        });
      }
      if (!Number.isFinite(data.longitude) || data.longitude! < -180 || data.longitude! > 180) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['longitude'],
          message: 'Longitude must be between -180 and 180',
        });
      }
    }
  });

export const listComplaintsQuerySchema = z.object({
  status: z.nativeEnum(ComplaintStatus).optional(),
  categoryKey: z.string().trim().max(40).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const complaintIdParamsSchema = z.object({
  id: z.string().uuid('Invalid complaint ID'),
});

export const submitFeedbackSchema = z
  .object({
    rating: z.enum(['satisfied', 'neutral', 'unsatisfied']),
    comment: z.string().trim().min(2, 'Feedback comment is required').max(1000),
  })
  .strict();
