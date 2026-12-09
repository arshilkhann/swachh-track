import { ALLOWED_UPLOAD_MIMES } from '../constants';

/**
 * Verifies image file signature (magic bytes) against allowed types
 * (JPEG, PNG, WEBP) so spoofed extensions or MIME headers are rejected.
 */
export function verifyImageMagicBytes(buffer: Buffer, declaredMime: string): boolean {
  if (!ALLOWED_UPLOAD_MIMES.has(declaredMime) || buffer.length < 12) {
    return false;
  }

  // JPEG: FF D8 FF
  if (declaredMime === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (declaredMime === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }

  // WEBP: "RIFF" .... "WEBP"
  if (declaredMime === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }

  return false;
}

export function extensionForMime(mime: string): string {
  switch (mime) {
    case 'image/jpeg':
      return '.jpg';
    case 'image/png':
      return '.png';
    case 'image/webp':
      return '.webp';
    default:
      return '.bin';
  }
}
