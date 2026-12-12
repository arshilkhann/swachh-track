import { useEffect, useRef, useState } from 'react';
import { decodeQrFromVideoFrame } from '../utils/qrHelper';

export type TaskCheckIn = { qrCode: string; latitude: number; longitude: number; accuracy: number };

export function getLocation() {
  return new Promise<GeolocationCoordinates>((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Location is unavailable on this device.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(position => resolve(position.coords), () => {
      reject(new Error('Allow precise location access to check in at the task stop.'));
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 });
  });
}

export function TaskQrCheckIn({
  onCheckIn,
  label = 'Scan task QR with camera',
  instructions = 'Scan this task’s posted QR tag within 150 metres of the stop to begin cleanup.',
}: {
  onCheckIn: (checkIn: TaskCheckIn) => Promise<void>;
  label?: string;
  instructions?: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const checkIn = useRef(onCheckIn);
  checkIn.current = onCheckIn;
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!scanning) return;
    let active = true;
    let stream: MediaStream | undefined;
    let timer: number | undefined;

    function fail(error: unknown) {
      if (!active) return;
      const response = error as { response?: { data?: { message?: string } } };
      setError(response.response?.data?.message ?? (error instanceof Error ? error.message : 'Check-in failed.'));
      setScanning(false);
    }

    async function scan() {
      if (!active || !video.current || !canvas.current) return;
      try {
        const qrCode = await decodeQrFromVideoFrame(video.current, canvas.current);
        if (!active) return;
        if (!qrCode) {
          timer = window.setTimeout(scan, 300);
          return;
        }
        stream?.getTracks().forEach(track => track.stop());
        const { latitude, longitude, accuracy } = await getLocation();
        if (!active) return;
        if (accuracy > 100) throw new Error('GPS signal is too weak. Move outdoors and try again.');
        await checkIn.current({ qrCode, latitude, longitude, accuracy });
        if (active) setScanning(false);
      } catch (error) {
        fail(error);
      }
    }

    async function openCamera() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Use HTTPS or localhost to access the camera.');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } });
        if (!active || !video.current) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        video.current.srcObject = stream;
        await video.current.play();
        void scan();
      } catch (error) {
        fail(error);
      }
    }

    void openCamera();
    return () => {
      active = false;
      window.clearTimeout(timer);
      stream?.getTracks().forEach(track => track.stop());
    };
  }, [scanning]);

  return (
    <div className="flex flex-col gap-2">
      <p>{instructions}</p>
      {error && <p role="alert">{error}</p>}
      {scanning && <video ref={video} playsInline muted className="max-h-64 w-full rounded bg-navy" />}
      <canvas ref={canvas} className="hidden" />
      <button type="button" className="rounded bg-light-primary px-4 py-2 text-light-on-primary"
        onClick={() => { setError(''); setScanning(value => !value); }}>
        {scanning ? 'Cancel scan' : label}
      </button>
    </div>
  );
}
