import { z } from 'zod';

export const pinStopSchema = z
  .object({
    stopId: z.string().uuid('Valid stopId is required'),
  })
  .strict();

export const updateGpsSchema = z
  .object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  })
  .strict();

export const scanQrSchema = z
  .object({
    qrCode: z.string().trim().min(3, 'QR code is required').max(120),
  })
  .strict();
