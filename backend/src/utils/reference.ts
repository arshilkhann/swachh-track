import crypto from 'crypto';

/**
 * Generates collision-resistant complaint and event reference codes:
 * e.g. NMC-2026-8F4A21 or EVT-2026-3C9B12
 */
export function generateUniqueReference(prefix: 'NMC' | 'EVT'): string {
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${year}-${suffix}`;
}
