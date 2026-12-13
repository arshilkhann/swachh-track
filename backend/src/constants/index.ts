import { ComplaintStatus } from '@prisma/client';

export const ALLOWED_UPLOAD_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const COMPLAINT_TRANSITIONS: Record<ComplaintStatus, ComplaintStatus[]> = {
  SUBMITTED: ['UNDER_REVIEW', 'ASSIGNED', 'REJECTED'],
  UNDER_REVIEW: ['ASSIGNED', 'REJECTED'],
  ASSIGNED: ['IN_PROGRESS', 'ASSIGNED'],
  IN_PROGRESS: ['PENDING_VERIFICATION', 'ASSIGNED'],
  PENDING_VERIFICATION: ['RESOLVED', 'IN_PROGRESS'],
  RESOLVED: [],
  REJECTED: [],
};

export const STATUS_TONE_MAP: Record<ComplaintStatus, string> = {
  SUBMITTED: 'outline',
  UNDER_REVIEW: 'primary',
  ASSIGNED: 'secondary',
  IN_PROGRESS: 'warning',
  PENDING_VERIFICATION: 'primary',
  RESOLVED: 'success',
  REJECTED: 'error',
};

export function canTransitionComplaintStatus(
  from: ComplaintStatus,
  to: ComplaintStatus
): boolean {
  return COMPLAINT_TRANSITIONS[from]?.includes(to) ?? false;
}

export function formatIstTimestamp(date: Date = new Date(), withSeconds = false): string {
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const istMs = date.getTime() + 5.5 * 60 * 60 * 1000;
  const ist = new Date(istMs);
  const dd = String(ist.getUTCDate()).padStart(2, '0');
  const mmm = months[ist.getUTCMonth()];
  const yyyy = ist.getUTCFullYear();
  const hh = String(ist.getUTCHours()).padStart(2, '0');
  const min = String(ist.getUTCMinutes()).padStart(2, '0');
  const sec = String(ist.getUTCSeconds()).padStart(2, '0');
  return withSeconds
    ? `${dd} ${mmm} ${yyyy}, ${hh}:${min}:${sec}`
    : `${dd} ${mmm} ${yyyy}, ${hh}:${min} IST`;
}

export function formatIstDateShort(date: Date = new Date()): string {
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const istMs = date.getTime() + 5.5 * 60 * 60 * 1000;
  const ist = new Date(istMs);
  return `${String(ist.getUTCDate()).padStart(2, '0')} ${months[ist.getUTCMonth()]} ${ist.getUTCFullYear()}`;
}

export function formatIstTimeOnly(date: Date = new Date()): string {
  const istMs = date.getTime() + 5.5 * 60 * 60 * 1000;
  const ist = new Date(istMs);
  const hh = String(ist.getUTCHours()).padStart(2, '0');
  const min = String(ist.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${min} IST`;
}

export function maskMobileNumber(phone?: string | null): string {
  if (!phone) return 'N/A';
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '****';
  return `******${digits.slice(-4)}`;
}

export const NMC_DIVISIONS = ['Nashik East', 'Nashik West', 'Nashik Road', 'Satpur', 'Cidco', 'Panchavati'] as const;
