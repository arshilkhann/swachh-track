import { ComplaintStatus } from '@prisma/client';
import { z } from 'zod';

export const reportQuerySchema = z
  .object({
    fromDate: z.string().trim().optional(),
    toDate: z.string().trim().optional(),
    ward: z.string().trim().max(120).optional(),
    categoryKey: z.string().trim().max(40).optional(),
    status: z.nativeEnum(ComplaintStatus).optional(),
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

export const auditQuerySchema = z.object({
  action: z.string().trim().max(80).optional(),
  actor: z.string().trim().max(100).optional(),
  target: z.string().trim().max(120).optional(),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
