import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env';

export const CHECK_IN_RADIUS_METRES = 150;

export function distanceMetres(aLat: number, aLng: number, bLat: number, bLng: number) {
  const radians = Math.PI / 180;
  const a = Math.sin((bLat - aLat) * radians / 2) ** 2
    + Math.cos(aLat * radians) * Math.cos(bLat * radians) * Math.sin((bLng - aLng) * radians / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(a, 1)));
}

type Task = { id: string; tenantId: string; assignedDriverId: string | null; assignedVehicleId: string | null };

export function createTaskTag(task: Task, latitude: number, longitude: number) {
  const location = `${latitude.toFixed(6)},${longitude.toFixed(6)}`;
  const signature = createHmac('sha256', env.JWT_ACCESS_SECRET)
    .update(JSON.stringify(['task-check-in-v1', task.tenantId, task.id, task.assignedDriverId, task.assignedVehicleId, location]))
    .digest('base64url');
  return `SWACHH-TASK:${location}:${signature}`;
}

export function verifyTaskTag(task: Task, value: string) {
  const match = /^SWACHH-TASK:(-?\d{1,2}\.\d{6}),(-?\d{1,3}\.\d{6}):[A-Za-z0-9_-]{43}$/.exec(value);
  if (!match) return null;
  const latitude = Number(match[1]);
  const longitude = Number(match[2]);
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  const expected = Buffer.from(createTaskTag(task, latitude, longitude));
  const received = Buffer.from(value);
  return expected.length === received.length && timingSafeEqual(expected, received) ? { latitude, longitude } : null;
}
