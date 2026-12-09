import { WasteType } from '@prisma/client';
import { z } from 'zod';

export const createEventSchema = z
  .object({
    eventName: z.string().trim().min(3).max(160),
    eventDate: z.string().trim().min(4).max(32),
    timeWindow: z.string().trim().min(3).max(80),
    guestScale: z.string().trim().min(3).max(80),
    wasteType: z.nativeEnum(WasteType),
    ward: z.string().trim().min(2).max(120),
    areaAddress: z.string().trim().min(5).max(300),
    vehicleReg: z.string().trim().min(4).max(24).transform((v) => v.toUpperCase()),
    notes: z.string().trim().max(1000).optional(),
  })
  .strict();

export const approveEventSchema = z
  .object({
    vehicleReg: z.string().trim().min(4).max(24).transform((v) => v.toUpperCase()),
    driverId: z.string().uuid('Valid driverId is required'),
  })
  .strict();

export const declineEventSchema = z
  .object({
    reason: z.string().trim().min(3, 'Decline reason is required').max(500),
  })
  .strict();
