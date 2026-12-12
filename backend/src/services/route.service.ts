import { runWithTenant } from '../config/database';
import { formatIstTimeOnly } from '../constants';
import { AuthContext } from '../middlewares/auth.middleware';
import { auditRepository } from '../repositories/audit.repository';
import { routeRepository } from '../repositories/route.repository';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/errors';
import { notificationService } from './notification.service';

function haversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function publicRoute<T extends { stops: Array<{ qrStopCode: string }> }>(route: T) {
  return { ...route, stops: route.stops.map(stop => ({ ...stop, qrStopCode: '' })) };
}

export const routeService = {
  async listRoutes(auth: AuthContext) {
    return runWithTenant(auth.tenantId, async (tx) => {
      const [routes, pinned] = await Promise.all([
        routeRepository.listRoutes(tx, auth.tenantId),
        routeRepository.listPinnedStops(tx, auth.tenantId, auth.userId),
      ]);

      const pinnedStopsByRoute: Record<string, string> = {};
      for (const p of pinned) {
        pinnedStopsByRoute[p.routeId] = p.stopId;
      }

      const visibleRoutes = auth.role === 'DRIVER'
        ? routes.filter(route => route.vehicleReg === auth.vehicleNumber)
        : routes;
      return { routes: visibleRoutes.map(publicRoute), pinnedStopsByRoute };
    });
  },

  async pinStop(auth: AuthContext, routeId: string, stopId: string) {
    const route = await runWithTenant(auth.tenantId, async (tx) => {
      const r = await routeRepository.findRouteById(tx, auth.tenantId, routeId);
      if (!r) throw new NotFoundError('Route not found');
      const stop = r.stops.find((s) => s.id === stopId);
      if (!stop) throw new BadRequestError('Stop does not belong to this route');

      await routeRepository.upsertPinnedStop(tx, auth.tenantId, auth.userId, routeId, stopId);
      return { route: r, stop };
    });

    const stopIdx = route.route.stops.findIndex((s) => s.id === stopId);
    const stopsAway = stopIdx - route.route.currentStopIndex;
    if (stopsAway === 1 || stopsAway === 0) {
      await notificationService.emitSafe({
        tenantId: auth.tenantId,
        recipientRole: 'CITIZEN',
        recipientUserId: auth.userId,
        title:
          stopsAway === 0
            ? `Collection Vehicle at ${route.stop.stopName}!`
            : `Collection Van Approaching ${route.stop.stopName}`,
        message:
          stopsAway === 0
            ? `${route.route.vehicleReg} (${route.route.routeCode}) is currently serving your pinned stop.`
            : `${route.route.vehicleReg} (${route.route.routeCode}) is 1 stop away from your pinned stop (ETA ${route.route.etaMinutesToNext} min).`,
        severity: stopsAway === 0 ? 'success' : 'warning',
        category: 'VEHICLE_NEARBY',
        actionRoute: 'citizen-track',
        actionLabel: 'Track Live Van',
        relatedEntityId: route.route.id,
      });
    }

    return { routeId, stopId };
  },

  async updateLiveGps(auth: AuthContext, routeId: string, lat: number, lng: number) {
    return runWithTenant(auth.tenantId, async (tx) => {
      const route = await routeRepository.findRouteById(tx, auth.tenantId, routeId);
      if (!route) throw new NotFoundError('Route not found');

      if (auth.role === 'DRIVER' && route.vehicleReg !== auth.vehicleNumber) {
        throw new ForbiddenError('This route is assigned to a different vehicle');
      }
      let closestIdx = route.currentStopIndex;
      let minDist = Infinity;
      route.stops.forEach((st, idx) => {
        const dist = haversineDistanceKm(lat, lng, st.lat, st.lng);
        if (dist < minDist) {
          minDist = dist;
          closestIdx = idx;
        }
      });

      const maxIdx = route.stops.length - 1;
      const nextIdx = minDist <= 0.45 ? closestIdx : route.currentStopIndex;
      const etaMinutes = nextIdx >= maxIdx ? 0 : Math.max(2, (maxIdx - nextIdx) * 3);

      const updated = await routeRepository.updateRouteProgress(tx, auth.tenantId, routeId, {
        currentLat: Number(lat.toFixed(5)),
        currentLng: Number(lng.toFixed(5)),
        currentStopIndex: nextIdx,
        etaMinutesToNext: etaMinutes,
        liveGpsActive: true,
        lastPingIst: formatIstTimeOnly(),
      });
      return updated && publicRoute(updated);
    });
  },

  async scanStopQr(auth: AuthContext, rawQrCode: string, requestId?: string) {
    const normalized = rawQrCode.trim().toUpperCase();
    if (!/^NMC-QR-[A-Z0-9-]+$/.test(normalized)) {
      throw new BadRequestError('Scan a valid NMC stop QR tag');
    }

    return runWithTenant(auth.tenantId, async (tx) => {
      const stop = await routeRepository.findStopByQrCode(tx, auth.tenantId, normalized);
      if (!stop) {
        throw new NotFoundError(`Unrecognized NMC stop QR code "${normalized}"`);
      }

      if (stop.route.vehicleReg !== auth.vehicleNumber) {
        throw new ForbiddenError('This stop is assigned to a different vehicle');
      }
      const visitedAtIst = formatIstTimeOnly();
      const recorded = await routeRepository.markStopVisited(
        tx,
        auth.tenantId,
        stop.id,
        visitedAtIst,
        auth.name
      );

      if (!recorded) {
        const existing = await routeRepository.findStopByQrCode(tx, auth.tenantId, normalized);
        return {
          routeCode: stop.route.routeCode,
          stopName: stop.stopName,
          visitedAtIst: existing?.visitedAtIst,
          alreadyVisited: true,
          route: publicRoute(existing?.route ?? stop.route),
        };
      }

      const maxIdx = stop.route.stops.length - 1;
      const stopIdx = stop.route.stops.findIndex((s) => s.id === stop.id);
      const nextIdx = Math.max(stop.route.currentStopIndex, stopIdx >= 0 ? stopIdx : 0);
      const etaMinutes = nextIdx >= maxIdx ? 0 : Math.max(2, (maxIdx - nextIdx) * 3);

      const updatedRoute = await routeRepository.updateRouteProgress(
        tx,
        auth.tenantId,
        stop.routeId,
        {
          currentStopIndex: nextIdx,
          currentLat: stop.lat,
          currentLng: stop.lng,
          etaMinutesToNext: etaMinutes,
          lastPingIst: visitedAtIst,
        }
      );

      await auditRepository.append(tx, {
        tenantId: auth.tenantId,
        actorId: auth.userId,
        actorLabel: `${auth.name} (${auth.role})`,
        action: 'STOP_QR_SCANNED',
        targetEntity: stop.qrStopCode,
        summary: `Area "${stop.stopName}" (${stop.route.routeCode}) verified visited via QR scan at ${visitedAtIst}.`,
        tone: 'success',
        requestId,
      });

      return {
        routeCode: stop.route.routeCode,
        stopName: stop.stopName,
        visitedAtIst,
        alreadyVisited: false,
        route: publicRoute(updatedRoute ?? stop.route),
      };
    });
  },
};
