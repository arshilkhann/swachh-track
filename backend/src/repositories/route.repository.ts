import { DbClient } from '../config/database';

export const routeRepository = {
  async listRoutes(db: DbClient, tenantId: string) {
    return db.vehicleRoute.findMany({
      where: { tenantId },
      include: {
        stops: { orderBy: { stopOrder: 'asc' } },
      },
      orderBy: { routeCode: 'asc' },
    });
  },

  async findRouteById(db: DbClient, tenantId: string, routeId: string) {
    return db.vehicleRoute.findFirst({
      where: { id: routeId, tenantId },
      include: {
        stops: { orderBy: { stopOrder: 'asc' } },
      },
    });
  },

  async findStopByQrCode(db: DbClient, tenantId: string, qrStopCode: string) {
    return db.vehicleRouteStop.findFirst({
      where: { tenantId, qrStopCode: qrStopCode.toUpperCase() },
      include: {
        route: {
          include: { stops: { orderBy: { stopOrder: 'asc' } } },
        },
      },
    });
  },

  async listPinnedStops(db: DbClient, tenantId: string, userId: string) {
    return db.pinnedRouteStop.findMany({
      where: { tenantId, userId },
    });
  },

  async upsertPinnedStop(
    db: DbClient,
    tenantId: string,
    userId: string,
    routeId: string,
    stopId: string
  ) {
    return db.pinnedRouteStop.upsert({
      where: {
        tenantId_userId_routeId: { tenantId, userId, routeId },
      },
      update: { stopId },
      create: { tenantId, userId, routeId, stopId },
    });
  },

  async updateRouteProgress(
    db: DbClient,
    tenantId: string,
    routeId: string,
    data: {
      currentStopIndex?: number;
      currentLat?: number;
      currentLng?: number;
      etaMinutesToNext?: number;
      liveGpsActive?: boolean;
      lastPingIst?: string;
    }
  ) {
    const existing = await db.vehicleRoute.findFirst({ where: { id: routeId, tenantId } });
    if (!existing) return null;
    return db.vehicleRoute.update({
      where: { id: existing.id },
      data,
      include: { stops: { orderBy: { stopOrder: 'asc' } } },
    });
  },

  async markStopVisited(
    db: DbClient,
    tenantId: string,
    stopId: string,
    visitedAtIst: string,
    visitedByDriver: string
  ) {
    const existing = await db.vehicleRouteStop.findFirst({ where: { id: stopId, tenantId } });
    if (!existing) return null;
    return db.vehicleRouteStop.update({
      where: { id: existing.id },
      data: { visitedAtIst, visitedByDriver },
    });
  },
};
