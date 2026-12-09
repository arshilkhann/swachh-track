import { describe, expect, it } from 'vitest';
import { canTransitionComplaintStatus } from '../../src/constants';
import { verifyImageMagicBytes } from '../../src/utils/fileValidation';
import { signAccessToken, verifyAccessToken } from '../../src/utils/jwt';
import { hashPassword, verifyPassword } from '../../src/utils/password';
import { createComplaintSchema } from '../../src/validators/complaint.validator';
import { registerSchema } from '../../src/validators/auth.validator';

describe('Complaint State Machine', () => {
  it('allows valid lifecycle transitions', () => {
    expect(canTransitionComplaintStatus('SUBMITTED', 'UNDER_REVIEW')).toBe(true);
    expect(canTransitionComplaintStatus('SUBMITTED', 'ASSIGNED')).toBe(true);
    expect(canTransitionComplaintStatus('SUBMITTED', 'REJECTED')).toBe(true);
    expect(canTransitionComplaintStatus('UNDER_REVIEW', 'ASSIGNED')).toBe(true);
    expect(canTransitionComplaintStatus('ASSIGNED', 'IN_PROGRESS')).toBe(true);
    expect(canTransitionComplaintStatus('IN_PROGRESS', 'PENDING_VERIFICATION')).toBe(true);
    expect(canTransitionComplaintStatus('PENDING_VERIFICATION', 'RESOLVED')).toBe(true);
    expect(canTransitionComplaintStatus('PENDING_VERIFICATION', 'IN_PROGRESS')).toBe(true);
  });

  it('rejects invalid jumps and terminal transitions', () => {
    expect(canTransitionComplaintStatus('SUBMITTED', 'RESOLVED')).toBe(false);
    expect(canTransitionComplaintStatus('SUBMITTED', 'IN_PROGRESS')).toBe(false);
    expect(canTransitionComplaintStatus('ASSIGNED', 'RESOLVED')).toBe(false);
    expect(canTransitionComplaintStatus('IN_PROGRESS', 'RESOLVED')).toBe(false);
    expect(canTransitionComplaintStatus('RESOLVED', 'IN_PROGRESS')).toBe(false);
    expect(canTransitionComplaintStatus('REJECTED', 'UNDER_REVIEW')).toBe(false);
  });
});

describe('File Magic-Byte Validation', () => {
  it('accepts valid JPEG, PNG, and WEBP headers', () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const webp = Buffer.from('RIFF\x00\x00\x00\x00WEBP', 'binary');

    expect(verifyImageMagicBytes(jpeg, 'image/jpeg')).toBe(true);
    expect(verifyImageMagicBytes(png, 'image/png')).toBe(true);
    expect(verifyImageMagicBytes(webp, 'image/webp')).toBe(true);
  });

  it('rejects spoofed text disguised as JPEG or SVG', () => {
    const fake = Buffer.from('<script>alert(1)</script>not-an-image');
    expect(verifyImageMagicBytes(fake, 'image/jpeg')).toBe(false);
    expect(verifyImageMagicBytes(fake, 'image/svg+xml')).toBe(false);
  });
});

describe('Password & JWT Helpers', () => {
  it('hashes and verifies passwords with bcrypt', async () => {
    const hash = await hashPassword('SecurePass#2026');
    expect(hash).not.toContain('SecurePass#2026');
    expect(await verifyPassword('SecurePass#2026', hash)).toBe(true);
    expect(await verifyPassword('WrongPass', hash)).toBe(false);
  });

  it('signs and verifies access token claims', () => {
    const token = signAccessToken({ userId: 'u-1', tenantId: 't-1' });
    const decoded = verifyAccessToken(token);
    expect(decoded.sub).toBe('u-1');
    expect(decoded.tenantId).toBe('t-1');
    expect(decoded.typ).toBe('access');
  });
});

describe('Zod Schema Validation', () => {
  it('rejects single coordinate without pair and out-of-range coordinates', () => {
    const base = {
      categoryKey: 'overflow',
      wasteType: 'DRY',
      title: 'Overflowing bin',
      description: 'Waste spilling onto street near Ramkund gate.',
      ward: 'Ward 04',
      area: 'Ramkund Gate',
    };

    expect(createComplaintSchema.safeParse(base).success).toBe(true);
    expect(createComplaintSchema.safeParse({ ...base, latitude: 19.99 }).success).toBe(false);
    expect(
      createComplaintSchema.safeParse({ ...base, latitude: 95, longitude: 73.78 }).success
    ).toBe(false);
    expect(
      createComplaintSchema.safeParse({ ...base, latitude: 19.9975, longitude: 73.7898 }).success
    ).toBe(true);
  });

  it('blocks privilege fields on public citizen registration', () => {
    const res = registerSchema.safeParse({
      name: 'Test User',
      email: 'test@example.com',
      phone: '+91 9823011204',
      password: 'password123',
      role: 'ADMIN',
    });
    expect(res.success).toBe(false);
  });
});
