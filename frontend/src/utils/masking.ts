export function maskMobileNumber(raw?: string): string {
  if (!raw) return '+91 ••••••0000';
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 4) return '••••••';
  const last4 = digits.slice(-4);
  if (trimmed.startsWith('+91') || (digits.length === 12 && digits.startsWith('91'))) {
    return `+91 ••••••${last4}`;
  }
  return `••••••${last4}`;
}
