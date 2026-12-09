import React, { useEffect, useMemo, useState } from 'react';
import { MobilePortalShell } from '../components/MobilePortalShell';
import { NashikMap } from '../components/NashikMap';
import { useApp } from '../context/AppContext';
import { formatDistanceLabel, haversineDistanceKm } from '../utils/geo';

export const CitizenVehicleTrackerScreen: React.FC = () => {
  const {
    vehicleRoutes,
    pinnedStopsByRoute,
    pinStopForRoute,
    advanceVehicleStop,
    resetVehicleRoute,
    navigate,
    t,
  } = useApp();
  const [selectedRouteId, setSelectedRouteId] = useState<string>(
    vehicleRoutes[0]?.id || 'rt-ward04'
  );
  const [autoSimulate, setAutoSimulate] = useState<boolean>(false);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatusMsg, setGpsStatusMsg] = useState<string | null>(null);

  const activeRoute = useMemo(
    () => vehicleRoutes.find((r) => r.id === selectedRouteId) || vehicleRoutes[0],
    [vehicleRoutes, selectedRouteId]
  );

  const locateCitizenGps = () => {
    if (!navigator.geolocation) {
      setGpsStatusMsg(t('gpsUnavailableMsg'));
      return;
    }
    setGpsStatusMsg(t('lockingGpsLabel'));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        });
        setGpsStatusMsg(null);
      },
      () => {
        setGpsStatusMsg(t('gpsDeniedMsg'));
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  useEffect(() => {
    if (!autoSimulate || !activeRoute) return;
    const timer = window.setInterval(() => {
      advanceVehicleStop(activeRoute.id);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [autoSimulate, activeRoute, advanceVehicleStop]);

  if (!activeRoute) {
    return null;
  }

  const totalStops = activeRoute.stops.length;
  const currentIdx = Math.min(activeRoute.currentStopIndex, totalStops - 1);
  const isCompleted = currentIdx >= totalStops - 1;
  const currentStop = activeRoute.stops[currentIdx];
  const nextStop = activeRoute.stops[Math.min(currentIdx + 1, totalStops - 1)];

  const pinnedStopId = pinnedStopsByRoute[activeRoute.id] || activeRoute.stops[3]?.id;
  const pinnedStopIdx = activeRoute.stops.findIndex((s) => s.id === pinnedStopId);
  const pinnedStop = activeRoute.stops[pinnedStopIdx >= 0 ? pinnedStopIdx : 0];
  const stopsAwayFromPinned =
    pinnedStopIdx >= 0 ? pinnedStopIdx - currentIdx : 0;

  const progressRatio = totalStops > 1 ? currentIdx / (totalStops - 1) : 1;

  const truckLat = activeRoute.currentLat || currentStop.lat;
  const truckLng = activeRoute.currentLng || currentStop.lng;
  const distToPinnedKm = pinnedStop
    ? haversineDistanceKm(truckLat, truckLng, pinnedStop.lat, pinnedStop.lng)
    : 0;
  const distToUserKm = userLocation
    ? haversineDistanceKm(truckLat, truckLng, userLocation.lat, userLocation.lng)
    : null;

  return (
    <MobilePortalShell
      portal="citizen"
      title={t('trackTitle')}
      subtitle={t('trackerSubtitle')}
      backRoute="citizen-dashboard"
      backLabel={t('backToDashboard')}
      activeTab="track"
    >
      {/* Desktop 2-Column Web Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* Ward / Route Selector Pills */}
          <section aria-label="Select ward collection route" className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="font-label text-label-md text-navy">{t('selectWardRoute')}</span>
          <span className="inline-flex items-center gap-1.5 text-label-sm font-label text-success">
            <span className="w-2 h-2 rounded-full bg-success animate-pulse" aria-hidden="true" />
            <span>{t('gpsLiveIst')}</span>
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {vehicleRoutes.map((rt) => {
            const isSelected = rt.id === activeRoute.id;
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
                <p className="font-mono text-mono-sm font-semibold leading-tight">
                  {rt.routeCode}
                </p>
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

      {/* Citilinc-Style Live Vehicle Status Card */}
      <section className="rounded-md overflow-hidden border border-light-outline-variant bg-light-surface-container-lowest shadow-sm">
        <div className="bg-navy text-on-navy p-4 flex flex-col gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-light-primary-container text-light-on-primary-container font-mono text-mono-sm font-semibold">
                  {activeRoute.routeCode}
                </span>
                <span className="font-mono text-mono-sm text-on-navy-container">
                  {activeRoute.vehicleReg}
                </span>
              </div>
              <h1 className="font-headline text-title-lg text-on-navy mt-1.5">
                {activeRoute.wardArea}
              </h1>
              <p className="text-body-sm text-on-navy-container">
                {activeRoute.vehicleType} · {activeRoute.wasteType}
              </p>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full font-label text-label-sm shrink-0 ${
                isCompleted
                  ? 'bg-light-secondary-container text-light-on-secondary-container'
                  : activeRoute.delayMinutes > 0
                  ? 'bg-warning-container text-on-warning-container'
                  : 'bg-success-container text-on-success-container'
              }`}
            >
              {isCompleted
                ? t('completedBadge')
                : activeRoute.delayMinutes > 0
                ? `${activeRoute.delayMinutes}${t('delaySuffix')}`
                : t('onTime')}
            </span>
          </div>

          <div className="rounded bg-navy-container/90 border border-on-navy/10 p-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  local_shipping
                </span>
              </div>
              <div className="min-w-0">
                <p className="font-label text-label-md text-on-navy truncate">
                  {isCompleted
                    ? `${t('reachedPrefix')} ${currentStop.stopName}`
                    : `${t('nextPrefix')} ${nextStop.stopName}`}
                </p>
                <p className="text-body-sm text-on-navy-container truncate">
                  {isCompleted
                    ? t('dailyComplete')
                    : `${t('atPrefix')} ${currentStop.stopName} · ${activeRoute.speedKmh} km/h`}
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="font-headline text-title-lg text-on-navy tabular-nums">
                {isCompleted ? t('doneLabel') : `${activeRoute.etaMinutesToNext} ${t('minUnit')}`}
              </p>
              <p className="text-[11px] text-on-navy-container tabular-nums">
                {activeRoute.windowIst} IST
              </p>
            </div>
          </div>
        </div>

        {/* Schematic Live Route Corridor Strip (SVG) */}
        <div className="px-4 pt-4 pb-3 border-b border-light-outline-variant bg-light-surface-container-low/60">
          <div className="flex items-center justify-between text-body-sm text-light-on-surface-variant mb-2">
            <span className="font-label text-label-sm text-navy">{t('liveRouteCorridor')}</span>
            <span className="font-mono text-[11px] tabular-nums">
              {t('pingLabel')} {activeRoute.lastPingIst}
            </span>
          </div>

          <div className="w-full">
            <svg
              viewBox="0 0 360 56"
              className="w-full h-14 overflow-visible"
              role="img"
              aria-label={`Live vehicle position on ${activeRoute.routeCode}`}
            >
              {/* Base Track */}
              <line
                x1="24"
                y1="26"
                x2="336"
                y2="26"
                stroke="#CBD5E1"
                strokeWidth="4"
                strokeLinecap="round"
              />
              {/* Completed Track */}
              <line
                x1="24"
                y1="26"
                x2={24 + 312 * progressRatio}
                y2="26"
                stroke="#047857"
                strokeWidth="4"
                strokeLinecap="round"
              />
              {/* Stop Dots */}
              {activeRoute.stops.map((st, idx) => {
                const cx = 24 + (312 * idx) / Math.max(1, totalStops - 1);
                const passed = idx <= currentIdx;
                const isPinned = st.id === pinnedStop.id;
                return (
                  <g key={st.id}>
                    <circle
                      cx={cx}
                      cy="26"
                      r={isPinned ? 6.5 : 5}
                      fill={passed ? '#047857' : '#FFFFFF'}
                      stroke={isPinned ? '#0037B0' : passed ? '#047857' : '#64748B'}
                      strokeWidth={isPinned ? 2.5 : 2}
                    />
                    <text
                      x={cx}
                      y="48"
                      textAnchor="middle"
                      fontSize="9"
                      fill={idx === currentIdx ? '#0F2942' : '#434655'}
                      fontWeight={idx === currentIdx || isPinned ? '700' : '500'}
                    >
                      {st.scheduledTimeIst}
                    </text>
                  </g>
                );
              })}
              {/* Moving Vehicle Indicator */}
              {(() => {
                const vx = 24 + 312 * progressRatio;
                return (
                  <g transform={`translate(${vx}, 10)`}>
                    <circle cx="0" cy="0" r="10" fill="#0037B0" />
                    <circle cx="0" cy="0" r="14" fill="#0037B0" opacity="0.2" />
                    <text
                      x="0"
                      y="3.5"
                      textAnchor="middle"
                      fontSize="9"
                      fill="#FFFFFF"
                      fontWeight="700"
                    >
                      V
                    </text>
                  </g>
                );
              })()}
            </svg>
          </div>
        </div>

        {/* Driver & Pinned Stop Alert */}
        <div className="p-3.5 flex flex-col gap-2.5">
          {pinnedStop && (
            <div
              className={`rounded p-2.5 border flex items-center justify-between gap-2 ${
                stopsAwayFromPinned === 0
                  ? 'bg-success-container border-success/30 text-on-success-container'
                  : stopsAwayFromPinned > 0
                  ? 'bg-light-secondary-container/70 border-light-primary/20 text-navy'
                  : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface-variant'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                  notifications_active
                </span>
                <p className="text-body-sm font-medium truncate">
                  {stopsAwayFromPinned === 0
                    ? `${t('vanAtStop')} (${pinnedStop.stopName})`
                    : stopsAwayFromPinned > 0
                    ? `${stopsAwayFromPinned} · ${pinnedStop.stopName} (${pinnedStop.scheduledTimeIst} IST)`
                    : `${t('clearedTag')}: ${pinnedStop.stopName} (${pinnedStop.etaTimeIst} IST)`}
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-body-sm text-light-on-surface-variant">
            <span>
              {t('driverLabel')} <strong className="text-navy">{activeRoute.driverName}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAutoSimulate((v) => !v)}
                className={`px-2.5 py-1 rounded font-label text-label-sm border transition-colors ${
                  autoSimulate
                    ? 'bg-success-container text-on-success-container border-success/40'
                    : 'bg-light-surface-container-low text-navy border-light-outline-variant hover:bg-light-surface-container'
                }`}
              >
                {autoSimulate ? t('liveFeedOn') : t('autoPlayGps')}
              </button>
              <button
                type="button"
                onClick={() => advanceVehicleStop(activeRoute.id)}
                className="px-2.5 py-1 rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container"
              >
                {t('nextStopBtn')}
              </button>
              <button
                type="button"
                onClick={() => resetVehicleRoute(activeRoute.id)}
                className="px-2 py-1 rounded border border-light-outline-variant text-light-on-surface-variant font-label text-label-sm hover:text-navy"
              >
                {t('resetBtn')}
              </button>
            </div>
          </div>
        </div>
        </section>

          {/* Missed Van Shortcut */}
          <section className="rounded bg-light-surface-container-low border border-light-outline-variant p-3.5 flex items-center justify-between gap-3">
            <div>
              <p className="font-label text-label-md text-navy">{t('missedStopTitle')}</p>
              <p className="text-body-sm text-light-on-surface-variant">
                {t('missedStopDesc')} {activeRoute.wardArea}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('citizen-submit')}
              className="px-3 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container shrink-0"
            >
              {t('reportMissedBtn')}
            </button>
          </section>
        </div>

        {/* Right Column: Live GIS Map + Citilinc-Style Stop Timeline */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {/* Interactive Live Location Tracking Map */}
          <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-3 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-title text-title-md text-navy">{t('liveMapHeading')}</h2>
                <p className="text-body-sm text-light-on-surface-variant tabular-nums">
                  {t('distanceToStopLabel')}:{' '}
                  <strong className="text-navy">{formatDistanceLabel(distToPinnedKm)}</strong>
                  {distToUserKm !== null && (
                    <>
                      {' '}
                      · {t('distanceToYouLabel')}:{' '}
                      <strong className="text-light-primary">
                        {formatDistanceLabel(distToUserKm)}
                      </strong>
                    </>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={locateCitizenGps}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-light-primary bg-light-surface-container-low text-light-primary font-label text-label-sm hover:bg-light-secondary-container/40"
              >
                <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                  my_location
                </span>
                <span>{userLocation ? t('gpsLockedBtn') : t('locateMeGpsBtn')}</span>
              </button>
            </div>

            {gpsStatusMsg && (
              <p className="text-body-sm text-warning font-label">{gpsStatusMsg}</p>
            )}

            <NashikMap
              heightClass="h-72 sm:h-80"
              route={activeRoute}
              pinnedStopId={pinnedStop?.id}
              userLocation={userLocation}
              onSelectStop={(stopId) => pinStopForRoute(activeRoute.id, stopId)}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-light-outline">
              <span>
                {t('vehicleCoordsLabel')}: {truckLat.toFixed(4)}° N, {truckLng.toFixed(4)}° E
              </span>
              <span>{t('clickStopToPinHint')}</span>
            </div>
          </section>

          <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-md text-navy">{t('scheduledStopsHeading')}</h2>
              <span className="text-body-sm text-light-on-surface-variant tabular-nums">
                {currentIdx + 1} / {totalStops} {t('stopsLabel')}
              </span>
            </div>

        <ol className="flex flex-col">
          {activeRoute.stops.map((stop, idx) => {
            const isPassed = idx < currentIdx;
            const isCurrent = idx === currentIdx;
            const isNext = idx === currentIdx + 1 && !isCompleted;
            const isPinned = stop.id === pinnedStop.id;
            const isLast = idx === totalStops - 1;

            return (
              <li key={stop.id} className="flex gap-3">
                {/* Left Time Column */}
                <div className="w-14 shrink-0 pt-0.5 text-right">
                  <p
                    className={`font-mono text-mono-sm tabular-nums ${
                      isCurrent || isNext ? 'font-bold text-navy' : 'text-light-on-surface-variant'
                    }`}
                  >
                    {stop.etaTimeIst}
                  </p>
                  <p className="font-mono text-[10px] text-light-outline tabular-nums">
                    {stop.scheduledTimeIst}
                  </p>
                </div>

                {/* Vertical Rail & Node */}
                <div className="flex flex-col items-center shrink-0">
                  {isCurrent ? (
                    <span className="w-6 h-6 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shadow-sm ring-4 ring-light-primary/15">
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        local_shipping
                      </span>
                    </span>
                  ) : isPassed ? (
                    <span className="w-6 h-6 rounded-full bg-success-container text-on-success-container flex items-center justify-center">
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        check
                      </span>
                    </span>
                  ) : (
                    <span
                      className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                        isNext
                          ? 'border-light-primary bg-light-secondary-container/40'
                          : 'border-light-outline-variant bg-light-surface-container-lowest'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isNext ? 'bg-light-primary animate-pulse' : 'bg-light-outline-variant'
                        }`}
                      />
                    </span>
                  )}
                  {!isLast && (
                    <div
                      className={`w-0.5 flex-1 min-h-[28px] my-1 ${
                        isPassed ? 'bg-success' : 'bg-light-outline-variant'
                      }`}
                    />
                  )}
                </div>

                {/* Stop Info Card */}
                <div className={`flex-1 pb-4 min-w-0 ${isLast ? 'pb-1' : ''}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p
                          className={`font-title text-body-md ${
                            isCurrent ? 'font-bold text-navy' : 'font-semibold text-light-on-surface'
                          }`}
                        >
                          {stop.stopName}
                        </p>
                        {isPinned && (
                          <span className="px-1.5 py-0.5 rounded bg-light-secondary-container text-light-on-secondary-container font-label text-[10px]">
                            {t('myStopTag')}
                          </span>
                        )}
                      </div>
                      <p className="text-body-sm text-light-on-surface-variant">{stop.landmark}</p>
                      <p className="font-mono text-[11px] text-light-outline mt-0.5">
                        {stop.coords}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      {isCurrent && (
                        <span className="px-2 py-0.5 rounded-full bg-light-primary text-light-on-primary font-label text-[10px]">
                          {t('hereNowTag')}
                        </span>
                      )}
                      {isNext && (
                        <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-[10px] tabular-nums">
                          {t('etaMinPrefix')} {activeRoute.etaMinutesToNext}m
                        </span>
                      )}
                      {stop.visitedAtIst ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-label text-success">
                          <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                            qr_code_2
                          </span>
                          <span>{t('qrVerifiedTag')} · {stop.visitedAtIst}</span>
                        </span>
                      ) : isPassed ? (
                        <span className="text-label-sm font-label text-success">{t('clearedTag')}</span>
                      ) : null}
                      {!isPinned && (
                        <button
                          type="button"
                          onClick={() => pinStopForRoute(activeRoute.id, stop.id)}
                          className="text-[11px] font-label text-light-primary hover:underline"
                        >
                          {t('pinStopBtn')}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
          </section>
        </div>
      </div>
    </MobilePortalShell>
  );
};
