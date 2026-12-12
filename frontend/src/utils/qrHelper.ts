import jsQR from 'jsqr';
import QRCode from 'qrcode';

export async function generateStopQrDataUrl(qrStopCode: string): Promise<string> {
  return QRCode.toDataURL(qrStopCode, {
    width: 240,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0F2942',
      light: '#FFFFFF',
    },
  });
}

export function extractQrStopCode(rawPayload: string): string {
  const trimmed = rawPayload.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('SWACHH-TASK:')) return trimmed;

  // Support JSON QR payloads if encoded externally
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as { code?: string; qrStopCode?: string; stopCode?: string };
      const val = parsed.qrStopCode || parsed.stopCode || parsed.code;
      if (typeof val === 'string') return val.trim().toUpperCase();
    } catch {
      // Fall back to direct string parsing
    }
  }

  // Support URL QR payloads e.g. https://swachhtrack.nmc/stop/NMC-QR-W04-04
  const match = trimmed.match(/(NMC-QR-[A-Z0-9-]+)/i);
  if (match) {
    return match[1].toUpperCase();
  }

  return trimmed.toUpperCase();
}

export async function decodeQrFromVideoFrame(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement
): Promise<string | null> {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }

  const width = Math.min(640, video.videoWidth);
  const scale = width / video.videoWidth;
  const height = Math.round(video.videoHeight * scale);
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(video, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);
  const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: 'attemptBoth',
  });
  if (decoded?.data) {
    return extractQrStopCode(decoded.data);
  }

  // Fallback to native BarcodeDetector when available
  const BarcodeDetectorCtor = (
    window as unknown as {
      BarcodeDetector?: new (opts?: { formats: string[] }) => {
        detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
      };
    }
  ).BarcodeDetector;

  if (BarcodeDetectorCtor) {
    try {
      const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
      const results = await detector.detect(video);
      const val = results.find((r) => Boolean(r.rawValue))?.rawValue;
      if (val) return extractQrStopCode(val);
    } catch {
      // Ignore native detector failure
    }
  }

  return null;
}

export function decodeQrFromDataUrl(dataUrl: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width || 240;
      canvas.height = img.height || 240;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'attemptBoth',
      });
      resolve(decoded?.data ? extractQrStopCode(decoded.data) : null);
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

export function decodeQrFromFile(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') {
        resolve(null);
        return;
      }
      const code = await decodeQrFromDataUrl(reader.result);
      resolve(code);
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}
