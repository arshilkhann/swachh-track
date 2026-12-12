import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MobilePortalShell } from '../components/MobilePortalShell';
import { NashikMap } from '../components/NashikMap';
import { useApp } from '../context/AppContext';
import {
  decodeQrFromDataUrl,
  decodeQrFromFile,
  decodeQrFromVideoFrame,
  generateStopQrDataUrl,
} from '../utils/qrHelper';

interface ScanFeedback {
  ok: boolean;
  message: string;
  routeCode?: string;
  stopName?: string;
  visitedAtIst?: string;
}

const RealQrPlate: React.FC<{
  code: string;
  onDataUrlReady?: (code: string, url: string) => void;
}> = ({ code, onDataUrlReady }) => {
  const [qrUrl, setQrUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    void generateStopQrDataUrl(code).then((url) => {
      if (!active) return;
      setQrUrl(url);
      onDataUrlReady?.(code, url);
    });
    return () => {
      active = false;
    };
  }, [code]);

  if (!qrUrl) {
    return (
      <div className="w-14 h-14 rounded border border-light-outline-variant bg-white flex items-center justify-center shrink-0">
        <span className="material-symbols-outlined text-title-md text-light-outline" aria-hidden="true">
          qr_code_2
        </span>
      </div>
    );
  }

  return (
    <img
      src={qrUrl}
      alt={`Scannable QR plate for ${code}`}
      className="w-14 h-14 rounded border border-light-outline-variant bg-white p-0.5 shrink-0 object-contain"
    />
  );
};

export const DriverQrScannerScreen: React.FC = () => {
  const { currentUser, vehicleRoutes, scanRouteStopQr, updateVehicleLiveCoords, t } = useApp();

  const driverVehicle = currentUser?.vehicleNumber || 'MH-15-GV-4821';
  const driverLabel =
    currentUser?.role === 'DRIVER'
      ? `${currentUser.name} · ${driverVehicle}`
      : 'Santosh P. · MH-15-GV-4821';

  const defaultRoute = useMemo(
    () => vehicleRoutes.find((r) => r.vehicleReg === driverVehicle) || vehicleRoutes[0],
    [vehicleRoutes, driverVehicle]
  );

  const [selectedRouteId, setSelectedRouteId] = useState<string>(
    defaultRoute?.id || 'rt-ward04'
  );
  const [manualCode, setManualCode] = useState<string>('');
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanningStopCode, setScanningStopCode] = useState<string | null>(null);
  const [liveGpsTracking, setLiveGpsTracking] = useState<boolean>(false);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);

  const qrDataUrlsRef = useRef<Record<string, string>>({});
  const qrImageInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const activeRoute = useMemo(
    () => vehicleRoutes.find((r) => r.id === selectedRouteId) || vehicleRoutes[0],
    [vehicleRoutes, selectedRouteId]
  );

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  // Cross-browser live camera QR frame decoding via jsQR + native BarcodeDetector fallback
  useEffect(() => {
    if (!cameraActive) return;

    const intervalId = window.setInterval(async () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2) return;
      try {
        const decodedCode = await decodeQrFromVideoFrame(video, canvas);
        if (decodedCode) {
          setManualCode(decodedCode);
          const res = await scanRouteStopQr(decodedCode);
          setFeedback(res);
          if (res.ok) {
            stopCamera();
          }
        }
      } catch {
        // Ignore transient decode frame failure
      }
    }, 350);

    return () => window.clearInterval(intervalId);
  }, [cameraActive, scanRouteStopQr]);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(t('qrCameraUnavailableMsg'));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError(t('qrCameraUnavailableMsg'));
      setCameraActive(false);
    }
  };

  const handleToggleDriverGps = () => {
    if (!activeRoute) return;
    if (liveGpsTracking) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setLiveGpsTracking(false);
      setGpsNotice(null);
      return;
    }

    if (!navigator.geolocation) {
      setGpsNotice(t('gpsUnavailableMsg'));
      return;
    }

    setLiveGpsTracking(true);
    setGpsNotice(t('driverGpsStreamingMsg'));

    const id = navigator.geolocation.watchPosition(
      (pos) => {
        updateVehicleLiveCoords(activeRoute.id, pos.coords.latitude, pos.coords.longitude);
        setGpsNotice(
          `${t('driverGpsSyncedPrefix')} ${pos.coords.latitude.toFixed(4)}° N, ${pos.coords.longitude.toFixed(4)}° E`
        );
      },
      () => {
        setLiveGpsTracking(false);
        setGpsNotice(t('gpsDeniedMsg'));
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 8000 }
    );
    watchIdRef.current = id;
  };

  const handleUploadQrImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    const decoded = await decodeQrFromFile(file);
    if (!decoded) {
      setFeedback({
        ok: false,
        message: t('qrImageNoCodeMsg'),
      });
      return;
    }
    setManualCode(decoded);
    const res = await scanRouteStopQr(decoded);
    setFeedback(res);
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await scanRouteStopQr(manualCode);
    setFeedback(res);
    if (res.ok) {
      setManualCode('');
    }
  };

  const handleTapStopScan = async (qrStopCode: string) => {
    setScanningStopCode(qrStopCode);
    const dataUrl =
      qrDataUrlsRef.current[qrStopCode] || (await generateStopQrDataUrl(qrStopCode));
    const decoded = (await decodeQrFromDataUrl(dataUrl)) || qrStopCode;
    setManualCode(decoded);
    const res = await scanRouteStopQr(decoded);
    setFeedback(res);
    setScanningStopCode(null);
    if (res.ok) {
      setManualCode('');
    }
  };

  if (!activeRoute) return <p role="status">No collection route is assigned.</p>;

  const visitedCount = activeRoute.stops.filter((s) => Boolean(s.visitedAtIst)).length;
  const nextUnvisitedStop = activeRoute.stops.find((s) => !s.visitedAtIst);

  return (
    <MobilePortalShell
      portal="driver"
      title={t('stopQrTitle')}
      subtitle={driverLabel}
      backRoute="driver-tasks"
      backLabel={t('backToMyTasks')}
      activeTab="scan"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* Route Selector Pills */}
          <section aria-label="Select assigned collection route" className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-navy">{t('collectionRouteLabel')}</span>
              <span className="font-mono text-mono-sm text-light-primary tabular-nums">
                {visitedCount}/{activeRoute.stops.length} {t('stopsVerifiedSuffix')}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {vehicleRoutes.map((rt) => {
                const isSelected = rt.id === activeRoute.id;
                const isOwnVehicle = rt.vehicleReg === driverVehicle;
                return (
                  <button
                    key={rt.id}
                    type="button"
                    onClick={() => setSelectedRouteId(rt.id)}
                    className={`px-2.5 py-2 rounded border text-left transition-colors ${
                      isSelected
                        ? 'bg-navy text-on-navy border-navy shadow-sm'
                        : 'bg-light-surface-container-lowest border-light-outline-variant text-navy hover:bg-light-surface-container-low'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-mono-sm font-semibold">{rt.routeCode}</span>
                      {isOwnVehicle && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? 'bg-success-container' : 'bg-success'
                          }`}
                          title="Assigned to your vehicle"
                        />
                      )}
                    </div>
                    <p
                      className={`text-[11px] truncate mt-0.5 ${
                        isSelected ? 'text-on-navy-container' : 'text-light-on-surface-variant'
                      }`}
                    >
                      {rt.wardArea.split(' · ')[0]}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Driver Live GPS Share Bar */}
          <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-3.5 flex flex-col gap-2 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-label text-label-sm text-navy">{t('driverLiveGpsHeading')}</p>
                <p className="font-mono text-[11px] text-light-on-surface-variant tabular-nums">
                  {activeRoute.currentLat.toFixed(4)}° N, {activeRoute.currentLng.toFixed(4)}° E
                </p>
              </div>
              <button
                type="button"
                onClick={handleToggleDriverGps}
                className={`px-3 py-1.5 rounded font-label text-label-sm inline-flex items-center gap-1.5 shrink-0 ${
                  liveGpsTracking
                    ? 'bg-success text-on-success'
                    : 'border border-light-primary text-light-primary hover:bg-light-secondary-container/40'
                }`}
              >
                <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                  my_location
                </span>
                <span>{liveGpsTracking ? t('stopLiveGpsBtn') : t('shareLiveGpsBtn')}</span>
              </button>
            </div>
            {gpsNotice && <p className="text-body-sm text-light-primary">{gpsNotice}</p>}
          </section>

          {/* Inline Feedback Banner */}
          {feedback && (
            <div
              role="status"
              className={`rounded border p-3.5 flex items-start gap-2.5 ${
                feedback.ok
                  ? 'bg-success-container border-success/40 text-on-success-container'
                  : 'bg-light-error-container border-light-error/40 text-light-on-error-container'
              }`}
            >
              <span className="material-symbols-outlined text-title-md shrink-0 mt-0.5" aria-hidden="true">
                {feedback.ok ? 'verified' : 'error'}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-title text-title-sm">
                  {feedback.ok ? `${t('areaMarkedVisited')} (${feedback.routeCode})` : t('qrScanFailed')}
                </p>
                <p className="text-body-sm mt-0.5">{feedback.message}</p>
              </div>
            </div>
          )}

          {/* Camera QR Viewfinder, QR Image Upload & Manual Entry */}
          <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden shadow-sm">
            <canvas ref={canvasRef} className="hidden" />
            <input
              ref={qrImageInputRef}
              type="file"
              accept="image/*"
              onChange={handleUploadQrImage}
              className="hidden"
            />

            <div className="bg-navy text-on-navy p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h1 className="font-title text-title-md text-on-navy">{t('wardStopQrScanner')}</h1>
                  <p className="text-body-sm text-on-navy-container">{t('scanPolePlateSub')}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => qrImageInputRef.current?.click()}
                    className="px-2.5 py-1.5 rounded border border-on-navy/30 text-on-navy font-label text-label-sm hover:bg-navy-container inline-flex items-center gap-1"
                    title={t('scanQrImageBtn')}
                  >
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      image_search
                    </span>
                    <span className="hidden sm:inline">{t('scanQrImageBtn')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={cameraActive ? stopCamera : startCamera}
                    className={`px-3 py-1.5 rounded font-label text-label-sm inline-flex items-center gap-1.5 shrink-0 ${
                      cameraActive
                        ? 'bg-light-error-container text-light-on-error-container'
                        : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container'
                    }`}
                  >
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      {cameraActive ? 'videocam_off' : 'qr_code_scanner'}
                    </span>
                    <span>{cameraActive ? t('stopCameraBtn') : t('startCameraBtn')}</span>
                  </button>
                </div>
              </div>

              {/* Viewfinder Area */}
              <div className="relative rounded overflow-hidden bg-navy-container/90 border border-on-navy/20 h-44 flex items-center justify-center">
                {cameraActive ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-center px-4">
                    <span className="material-symbols-outlined text-display-sm text-on-navy-container/80" aria-hidden="true">
                      qr_code_2
                    </span>
                    <p className="text-body-sm text-on-navy-container">
                      {nextUnvisitedStop
                        ? `${t('nextPrefix')} ${nextUnvisitedStop.stopName} (${nextUnvisitedStop.qrStopCode})`
                        : t('allStopsVerifiedMsg')}
                    </p>
                  </div>
                )}

                {/* Scan Reticle Corner Frame */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="w-32 h-32 relative">
                    <span className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-success-container rounded-tl" />
                    <span className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-success-container rounded-tr" />
                    <span className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-success-container rounded-bl" />
                    <span className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-success-container rounded-br" />
                    {(cameraActive || scanningStopCode) && (
                      <span className="absolute left-1 right-1 top-1/2 h-0.5 bg-success-container animate-pulse shadow-sm" />
                    )}
                  </div>
                </div>
              </div>

              {cameraError && (
                <p className="text-body-sm text-warning-container bg-navy-container/90 rounded px-3 py-2 border border-warning/30">
                  {cameraError}
                </p>
              )}
            </div>

            {/* Manual / Fallback Pole Code Form */}
            <form onSubmit={handleManualSubmit} className="p-4 flex flex-col gap-2.5">
              <label htmlFor="qr-stop-code-input" className="font-label text-label-md text-navy">
                {t('poleQrEntryLabel')}
              </label>
              <div className="flex gap-2">
                <input
                  id="qr-stop-code-input"
                  type="text"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder={nextUnvisitedStop?.qrStopCode || 'NMC-QR-W04-04'}
                  className="flex-1 min-w-0 px-3 py-2.5 rounded border border-light-outline-variant bg-light-surface-container-low font-mono text-body-md text-navy uppercase focus:outline-none focus:border-light-primary"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container shrink-0"
                >
                  {t('markVisitedBtn')}
                </button>
              </div>
              <p className="text-body-sm text-light-on-surface-variant">{t('qrScannerHelp')}</p>
            </form>
          </section>
        </div>

        {/* Right Column: Route GIS Map + Stop Checkpoints with Scannable QR Plates */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-2.5 shadow-sm">
            <h2 className="font-title text-title-md text-navy">{t('liveMapHeading')}</h2>
            <NashikMap heightClass="h-56" route={activeRoute} />
          </section>

          <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-title text-title-md text-navy">
                  {activeRoute.wardArea} · {t('stopsLabel')}
                </h2>
                <p className="text-body-sm text-light-on-surface-variant">
                  {t('th_veh')} {activeRoute.vehicleReg} · {activeRoute.windowIst} IST
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              {activeRoute.stops.map((stop, idx) => {
                const isVisited = Boolean(stop.visitedAtIst);
                const isScanning = scanningStopCode === stop.qrStopCode;
                return (
                  <article
                    key={stop.id}
                    className={`rounded border p-3 flex items-center justify-between gap-3 ${
                      isVisited
                        ? 'bg-success-container/30 border-success/30'
                        : 'bg-light-surface-container-low/50 border-light-outline-variant'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <RealQrPlate
                        code={stop.qrStopCode}
                        onDataUrlReady={(c, url) => {
                          qrDataUrlsRef.current[c] = url;
                        }}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-semibold text-light-primary">
                            #{idx + 1} · {stop.qrStopCode}
                          </span>
                        </div>
                        <h3 className="font-title text-title-sm text-navy truncate">{stop.stopName}</h3>
                        <p className="text-body-sm text-light-on-surface-variant truncate">
                          {stop.landmark} · {stop.scheduledTimeIst}
                        </p>
                        {isVisited && (
                          <p className="font-mono text-[11px] text-success mt-0.5">
                            {t('qrVerifiedTag')} · {stop.visitedAtIst}
                            {stop.visitedByDriver ? ` · ${stop.visitedByDriver}` : ''}
                          </p>
                        )}
                      </div>
                    </div>

                    {isVisited ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm shrink-0">
                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                          check_circle
                        </span>
                        <span>{t('visitedBadge')}</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={isScanning}
                        onClick={() => void handleTapStopScan(stop.qrStopCode)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container disabled:opacity-60 shrink-0"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          qr_code_scanner
                        </span>
                        <span>{isScanning ? t('scanningLabel') : t('scanQrBtn')}</span>
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </MobilePortalShell>
  );
};
