import React, { useMemo, useState } from 'react';
import { MobilePortalShell } from '../components/MobilePortalShell';
import { NashikMap } from '../components/NashikMap';
import { useApp } from '../context/AppContext';
import { TaskQrCheckIn } from '../components/TaskQrCheckIn';

interface ScanFeedback {
  ok: boolean;
  message: string;
  routeCode?: string;
  stopName?: string;
  visitedAtIst?: string;
}

export const DriverQrScannerScreen: React.FC = () => {
  const { currentUser, vehicleRoutes, scanRouteStopQr, sharedRouteId, setSharedRouteId, gpsNotice, t } = useApp();

  const driverVehicle = currentUser?.vehicleNumber ?? '';
  const driverLabel =
    currentUser?.role === 'DRIVER'
      ? `${currentUser.name} · ${driverVehicle}`
      : '';

  const defaultRoute = useMemo(
    () => vehicleRoutes.find((r) => r.vehicleReg === driverVehicle) || vehicleRoutes[0],
    [vehicleRoutes, driverVehicle]
  );

  const [selectedRouteId, setSelectedRouteId] = useState<string>(
    defaultRoute?.id ?? ''
  );
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);

  const activeRoute = useMemo(
    () => vehicleRoutes.find((r) => r.id === selectedRouteId) || vehicleRoutes[0],
    [vehicleRoutes, selectedRouteId]
  );

  const liveGpsTracking = Boolean(activeRoute && sharedRouteId === activeRoute.id);
  const handleToggleDriverGps = () => setSharedRouteId(liveGpsTracking ? null : activeRoute?.id ?? null);

  if (!activeRoute) return (
    <MobilePortalShell portal="driver" title={t('stopQrTitle')} subtitle={driverLabel} activeTab="scan">
      <p role="status">No collection route is assigned to your vehicle.</p>
    </MobilePortalShell>
  );

  const nextUnvisitedStop = activeRoute.stops.find(stop => !stop.visitedAtIst);
  const visitedCount = activeRoute.stops.filter((s) => Boolean(s.visitedAtIst)).length;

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

          <section className="rounded border border-light-outline-variant bg-light-surface-container-lowest p-4">
            <h2 className="font-title text-title-md">{t('wardStopQrScanner')}</h2>
            <TaskQrCheckIn
              label={t('startCameraBtn')}
              instructions="Point your camera at the route stop’s posted QR. Precise location is required."
              onCheckIn={async checkIn => {
                setFeedback(null);
                const result = await scanRouteStopQr(checkIn);
                if (!result.ok) throw new Error(result.message);
                setFeedback(result);
              }}
            />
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

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-semibold text-light-primary">
                            #{idx + 1}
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

                    {isVisited ? <span>{t('visitedBadge')}</span> : <span>Awaiting scan</span>}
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
