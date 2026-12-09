import { WARD_COORDINATES, normalizeWasteType } from '../data/seedData';
import { ComplaintRecord, GarbageHotspot, HotspotSeverity, WasteType } from '../types';

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatDistanceLabel(km: number): string {
  if (!Number.isFinite(km) || km < 0) return '—';
  if (km < 1) {
    return `${Math.max(10, Math.round(km * 1000))} m`;
  }
  return `${km.toFixed(2)} km`;
}

export function getComplaintCoords(c: ComplaintRecord): { lat: number; lng: number } {
  const parsedLat = c.latitude ? Number.parseFloat(c.latitude) : Number.NaN;
  const parsedLng = c.longitude ? Number.parseFloat(c.longitude) : Number.NaN;
  if (Number.isFinite(parsedLat) && Number.isFinite(parsedLng)) {
    return { lat: parsedLat, lng: parsedLng };
  }
  const wardPrefix = c.ward.split(' — ')[0].trim();
  return WARD_COORDINATES[wardPrefix] || { lat: 19.9975, lng: 73.7898 };
}

export function detectGarbageHotspots(complaints: ComplaintRecord[]): GarbageHotspot[] {
  interface ClusterAccumulator {
    items: ComplaintRecord[];
    latSum: number;
    lngSum: number;
  }

  const clusters: ClusterAccumulator[] = [];

  for (const complaint of complaints) {
    const coords = getComplaintCoords(complaint);
    let matchedCluster: ClusterAccumulator | null = null;

    for (const cluster of clusters) {
      const avgLat = cluster.latSum / cluster.items.length;
      const avgLng = cluster.lngSum / cluster.items.length;
      const distKm = haversineDistanceKm(avgLat, avgLng, coords.lat, coords.lng);
      const sameArea =
        cluster.items[0].area.toLowerCase() === complaint.area.toLowerCase() &&
        cluster.items[0].ward.split(' — ')[0] === complaint.ward.split(' — ')[0];
      if (distKm <= 0.85 || sameArea) {
        matchedCluster = cluster;
        break;
      }
    }

    if (matchedCluster) {
      matchedCluster.items.push(complaint);
      matchedCluster.latSum += coords.lat;
      matchedCluster.lngSum += coords.lng;
    } else {
      clusters.push({
        items: [complaint],
        latSum: coords.lat,
        lngSum: coords.lng,
      });
    }
  }

  const hotspots: GarbageHotspot[] = clusters.map((cluster, idx) => {
    const count = cluster.items.length;
    const activeCount = cluster.items.filter(
      (c) => c.status !== 'RESOLVED' && c.status !== 'REJECTED'
    ).length;
    const hasBioMedical = cluster.items.some((c) => normalizeWasteType(c.wasteType) === 'HOSPITAL');
    const hasHighPriorityOpen = cluster.items.some(
      (c) => c.priority === 'High' && c.status !== 'RESOLVED' && c.status !== 'REJECTED'
    );

    let severity: HotspotSeverity = 'Moderate';
    if (count >= 3 || (activeCount >= 2 && hasHighPriorityOpen) || (hasBioMedical && activeCount >= 1)) {
      severity = 'Critical';
    } else if (count >= 2 || hasHighPriorityOpen) {
      severity = 'High';
    }

    const wasteCounts = new Map<WasteType, number>();
    for (const item of cluster.items) {
      const wt = normalizeWasteType(item.wasteType);
      wasteCounts.set(wt, (wasteCounts.get(wt) || 0) + 1);
    }
    const dominantWasteType =
      Array.from(wasteCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || 'DRY';

    const primary = cluster.items[0];
    return {
      id: `hs-${idx + 1}-${primary.ward.split(' — ')[0].replace(/\s+/g, '')}`,
      area: primary.area,
      ward: primary.ward,
      latitude: Number((cluster.latSum / count).toFixed(4)),
      longitude: Number((cluster.lngSum / count).toFixed(4)),
      complaintCount: count,
      activeCount,
      severity,
      dominantWasteType,
      lastReportedIst: primary.submittedAtIst,
      complaintRefs: cluster.items.map((c) => c.reference),
      radiusMeters: Math.min(450, 160 + count * 75),
    };
  });

  const severityOrder: Record<HotspotSeverity, number> = {
    Critical: 0,
    High: 1,
    Moderate: 2,
  };

  return hotspots.sort((a, b) => {
    const sevDiff = severityOrder[a.severity] - severityOrder[b.severity];
    if (sevDiff !== 0) return sevDiff;
    return b.complaintCount - a.complaintCount;
  });
}
