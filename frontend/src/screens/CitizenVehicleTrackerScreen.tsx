import { useEffect, useState } from 'react';
import { getRouteSnapshot, pinStopApi } from '../api/routes';
import { MobilePortalShell } from '../components/MobilePortalShell';
import { NashikMap } from '../components/NashikMap';
import { useApp } from '../context/AppContext';
import { formatDistanceLabel, haversineDistanceKm } from '../utils/geo';

const FRESH_GPS_MS = 60000;
const ARRIVAL_RADIUS_KM = 0.1;

export function CitizenVehicleTrackerScreen() {
  const { t } = useApp();
  const [snapshot, setSnapshot] = useState<Awaited<ReturnType<typeof getRouteSnapshot>>>();
  const [routeId, setRouteId] = useState('');
  const [locationError, setLocationError] = useState('');
  const [pinError, setPinError] = useState('');
  const [now, setNow] = useState(Date.now);
  const [pinning, setPinning] = useState(false);

  useEffect(() => {
    let active = true;
    let pending = false;
    const load = async () => {
      if (pending) return;
      pending = true;
      try {
        const result = await getRouteSnapshot();
        if (active) {
          setSnapshot(result);
          setLocationError('');
        }
      } catch {
        if (active) setLocationError('Could not refresh vehicle location. The map shows the last received update.');
      } finally {
        if (active) setNow(Date.now());
        pending = false;
      }
    };
    void load();
    const timer = window.setInterval(load, 10000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const routes = snapshot?.routes ?? [];
  const route = routes.find(item => item.id === routeId) ?? routes[0];
  const pinnedId = route ? snapshot?.pinnedStopsByRoute[route.id] : undefined;
  const pinned = route?.stops.find(stop => stop.id === pinnedId);
  const reported = route?.gpsReportedAt ? Date.parse(route.gpsReportedAt) : 0;
  const fresh = Boolean(reported && now - reported <= FRESH_GPS_MS);
  const nearest = route && reported
    ? route.stops.map(stop => ({ stop, distance: haversineDistanceKm(route.currentLat, route.currentLng, stop.lat, stop.lng) }))
      .reduce<{ stop: typeof route.stops[number]; distance: number } | undefined>((closest, candidate) =>
        !closest || candidate.distance < closest.distance ? candidate : closest, undefined)
    : undefined;

  async function pin(stopId: string) {
    if (!route || pinning) return;
    setPinning(true);
    setPinError('');
    try {
      await pinStopApi(route.id, stopId);
      setSnapshot(previous => previous && {
        ...previous,
        pinnedStopsByRoute: { ...previous.pinnedStopsByRoute, [route.id]: stopId },
      });
    } catch {
      setPinError('Could not save that stop. Try again.');
    } finally {
      setPinning(false);
    }
  }

  return (
    <MobilePortalShell portal="citizen" title={t('trackTitle')} subtitle={t('trackerSubtitle')}
      backRoute="citizen-dashboard" backLabel={t('backToDashboard')} activeTab="track">
      {locationError && <p role="alert">{locationError}</p>}
      {pinError && <p role="alert">{pinError}</p>}
      {!route ? (
        <p role="status">{snapshot ? 'No collection routes are available.' : 'Waiting for route data…'}</p>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[2fr_1fr]">
          <section className="rounded border border-light-outline-variant bg-light-surface-container-lowest p-4">
            <label className="flex flex-col gap-1 font-label">
              Collection route
              <select className="rounded border p-2" value={route.id} onChange={event => setRouteId(event.target.value)}>
                {routes.map(item => <option key={item.id} value={item.id}>{item.wardArea} · {item.vehicleReg}</option>)}
              </select>
            </label>
            <p role="status" className="py-3">
              {!reported ? 'Waiting for the driver to share GPS.'
                : !fresh ? 'GPS is stale. Showing the last known vehicle position.'
                : nearest && nearest.distance <= ARRIVAL_RADIUS_KM ? 'Vehicle is near ' + nearest.stop.stopName + '.'
                : 'Live vehicle location'}
            </p>
            {reported > 0 && (
              <p className="pb-2 text-body-sm">
                Last GPS update {new Date(reported).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
                {pinned && (' · ' + formatDistanceLabel(haversineDistanceKm(route.currentLat, route.currentLng, pinned.lat, pinned.lng)) + ' from ' + pinned.stopName)}
              </p>
            )}
            <NashikMap route={route} pinnedStopId={pinnedId} onSelectStop={stopId => void pin(stopId)} heightClass="h-80" />
          </section>
          <section className="rounded border border-light-outline-variant bg-light-surface-container-lowest p-4">
            <h2 className="font-title text-title-md">Route stops</h2>
            <ul className="divide-y divide-light-outline-variant">
              {route.stops.map(stop => (
                <li key={stop.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p>{stop.stopName}</p>
                    <p className="text-body-sm">Scheduled {stop.scheduledTimeIst} IST</p>
                    {stop.visitedAtIst && <p className="text-body-sm">QR check-in recorded · {stop.visitedAtIst}</p>}
                  </div>
                  <button type="button" aria-pressed={stop.id === pinnedId} disabled={pinning}
                    className="rounded border px-3 py-1" onClick={() => void pin(stop.id)}>
                    {stop.id === pinnedId ? 'Pinned' : 'Pin stop'}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </MobilePortalShell>
  );
}
