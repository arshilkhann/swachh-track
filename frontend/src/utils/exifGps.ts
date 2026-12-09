import exifr from 'exifr';

export interface ExifGpsResult {
  hasGps: boolean;
  latitude?: string;
  longitude?: string;
  cameraModel?: string;
  capturedAt?: string;
}

export async function verifyPhotoExifGps(file: File): Promise<ExifGpsResult> {
  try {
    const gps = await exifr.gps(file);
    let parsedMeta: Record<string, unknown> | undefined;
    try {
      parsedMeta = await exifr.parse(file, ['Make', 'Model', 'DateTimeOriginal']);
    } catch {
      parsedMeta = undefined;
    }

    const lat = gps?.latitude;
    const lng = gps?.longitude;
    if (typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)) {
      const make = typeof parsedMeta?.Make === 'string' ? parsedMeta.Make.trim() : '';
      const model = typeof parsedMeta?.Model === 'string' ? parsedMeta.Model.trim() : '';
      const cameraModel = [make, model].filter(Boolean).join(' ') || 'Camera EXIF GPS';
      const dt = parsedMeta?.DateTimeOriginal instanceof Date
        ? parsedMeta.DateTimeOriginal.toLocaleString('en-IN')
        : undefined;
      return {
        hasGps: true,
        latitude: lat.toFixed(4),
        longitude: lng.toFixed(4),
        cameraModel,
        capturedAt: dt,
      };
    }
    return { hasGps: false };
  } catch {
    return { hasGps: false };
  }
}

export function captureGeotaggedCameraFrame(
  video: HTMLVideoElement,
  info: {
    latitude: string;
    longitude: string;
    ward: string;
    timestampIst: string;
  }
): string | null {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }
  const width = Math.min(960, video.videoWidth);
  const height = Math.round((video.videoHeight * width) / video.videoWidth);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.drawImage(video, 0, 0, width, height);

  // Stamp verified civic geotag strip at bottom of captured frame
  const barHeight = Math.max(46, Math.round(height * 0.13));
  ctx.fillStyle = 'rgba(15, 41, 66, 0.86)';
  ctx.fillRect(0, height - barHeight, width, barHeight);

  ctx.fillStyle = '#D1FAE5';
  ctx.font = `600 ${Math.max(12, Math.round(width * 0.018))}px monospace`;
  ctx.fillText(
    `GPS GEOTAG: ${info.latitude}° N, ${info.longitude}° E · LIVE CAMERA`,
    14,
    height - barHeight + Math.round(barHeight * 0.44)
  );

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `500 ${Math.max(11, Math.round(width * 0.016))}px sans-serif`;
  ctx.fillText(
    `${info.ward} · ${info.timestampIst}`,
    14,
    height - barHeight + Math.round(barHeight * 0.8)
  );

  return canvas.toDataURL('image/jpeg', 0.88);
}
