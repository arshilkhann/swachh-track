import { ComplaintStatus, PriorityLevel } from '@prisma/client';
import { z } from 'zod';

export const queueQuerySchema = z
  .object({
    status: z.union([z.nativeEnum(ComplaintStatus), z.literal('ALL'), z.literal('ALL_ACTIVE')]).optional(),
    ward: z.string().trim().max(120).optional(),
    categoryKey: z.string().trim().max(40).optional(),
    priority: z.nativeEnum(PriorityLevel).optional(),
    fromDate: z.string().trim().optional(),
    toDate: z.string().trim().optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .superRefine((data, ctx) => {
    if (data.fromDate && Number.isNaN(Date.parse(data.fromDate))) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['fromDate'], message: 'Invalid fromDate' });
    }
    if (data.toDate && Number.isNaN(Date.parse(data.toDate))) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['toDate'], message: 'Invalid toDate' });
    }
    if (data.fromDate && data.toDate && Date.parse(data.fromDate) > Date.parse(data.toDate)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['fromDate'],
        message: 'fromDate cannot be after toDate',
      });
    }
  });

export const reviewComplaintSchema = z
  .object({
    priority: z.nativeEnum(PriorityLevel).optional(),
    moveToUnderReview: z.boolean().optional(),
    internalNote: z.string().trim().max(1000).optional(),
  })
  .strict();

export const assignComplaintSchema = z
  .object({
    driverId: z.string().uuid('Valid driverId is required'),
    vehicleId: z.string().uuid().optional(),
    vehicleReg: z.string().trim().min(4).max(24).optional(),
    priority: z.nativeEnum(PriorityLevel).optional(),
    reason: z.string().trim().min(3).max(500).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!data.vehicleId && !data.vehicleReg) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['vehicleReg'],
        message: 'Either vehicleId or vehicleReg is required',
      });
    }
  });

export const reasonRequiredSchema = z
  .object({
    reason: z.string().trim().min(3, 'A mandatory reason (min 3 chars) is required').max(500),
  })
  .strict();

export const verifyComplaintSchema = z
  .object({
    note: z.string().trim().max(500).optional(),
  })
  .strict();

export const taskTagSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
}).strict();

export const taskCheckInSchema = taskTagSchema.extend({
  qrCode: z.string().trim().min(1).max(160),
  accuracy: z.number().finite().positive().max(100, 'Location accuracy must be within 100 metres'),
}).strict();

export const driverEvidenceSchema = z
  .object({
    evidenceId: z.string().uuid(),
    photoName: z.string().trim().min(1).max(200).optional(),
    photoMeta: z.string().trim().max(300).optional(),
    note: z.string().trim().min(3, 'Completion note is required').max(1000),
  })
  .strict();
