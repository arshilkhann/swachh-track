import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import {
  ComplaintRecord,
  GarbageHotspot,
  ScheduledVehicleRoute,
} from '../types';
import { getComplaintCoords } from '../utils/geo';

interface NashikMapProps {
  center?: [number, number];
  zoom?: number;
  heightClass?: string;
  route?: ScheduledVehicleRoute;
  pinnedStopId?: string;
  userLocation?: { lat: number; lng: number } | null;
  hotspots?: GarbageHotspot[];
  selectedHotspotId?: string;
  onSelectHotspot?: (id: string) => void;
  complaints?: ComplaintRecord[];
  onSelectStop?: (stopId: string) => void;
}

const DEFAULT_NASHIK: [number, number] = [19.9975, 73.7898];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const NashikMap: React.FC<NashikMapProps> = ({
  center = DEFAULT_NASHIK,
  zoom = 13,
  heightClass = 'h-72 sm:h-80',
  route,
  pinnedStopId,
  userLocation,
  hotspots = [],
  selectedHotspotId,
  onSelectHotspot,
  complaints = [],
  onSelectStop,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const lastViewKeyRef = useRef<string>('');

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center,
      zoom,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const handleResize = () => {
      map.invalidateSize();
    };
    const timer = window.setTimeout(handleResize, 120);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const boundsPoints: L.LatLngExpression[] = [];

    // 1. Scheduled Route Polyline, Stops, and Live Vehicle Marker
    if (route && route.stops.length > 0) {
      const routeCoords: [number, number][] = route.stops.map((s) => [s.lat, s.lng]);
      routeCoords.forEach((pt) => boundsPoints.push(pt));

      L.polyline(routeCoords, {
        color: '#0F2942',
        weight: 4,
        opacity: 0.72,
        dashArray: '8 6',
      }).addTo(group);

      const completedCoords = route.stops
        .slice(0, route.currentStopIndex + 1)
        .map((s): [number, number] => [s.lat, s.lng]);
      if (completedCoords.length >= 2) {
        L.polyline(completedCoords, {
          color: '#00684A',
          weight: 5,
          opacity: 0.92,
        }).addTo(group);
      }

      route.stops.forEach((stop, idx) => {
        const isCurrent = idx === route.currentStopIndex;
        const isVisited = Boolean(stop.visitedAtIst) || idx < route.currentStopIndex;
        const isPinned = stop.id === pinnedStopId;

        const bg = isCurrent
          ? '#00684A'
          : isVisited
            ? '#1E7A56'
            : isPinned
              ? '#B45309'
              : '#FFFFFF';
        const fg = isCurrent || isVisited || isPinned ? '#FFFFFF' : '#0F2942';
        const border = isPinned ? '#F59E0B' : '#0F2942';

        const icon = L.divIcon({
          className: 'nmc-stop-divicon',
          html: `<div style="width:26px;height:26px;border-radius:9999px;background:${bg};color:${fg};border:2px solid ${border};display:flex;align-items:center;justify-content:center;font-weight:700;font-size:11px;box-shadow:0 2px 6px rgba(15,41,66,0.35);">${
            isVisited && !isCurrent ? '✓' : idx + 1
          }</div>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        });

        const marker = L.marker([stop.lat, stop.lng], { icon }).addTo(group);
        marker.bindPopup(
          `<div style="font-family:sans-serif;min-width:170px;">
            <div style="font-weight:700;color:#0F2942;font-size:13px;">${escapeHtml(stop.stopName)}</div>
            <div style="color:#475569;font-size:11px;margin-top:2px;">${escapeHtml(stop.landmark)}</div>
            <div style="margin-top:6px;font-size:11px;color:#0F2942;">
              <strong>ETA:</strong> ${escapeHtml(stop.etaTimeIst)} IST · <strong>QR:</strong> ${escapeHtml(stop.qrStopCode)}
            </div>
            ${
              stop.visitedAtIst
                ? `<div style="margin-top:4px;font-size:11px;color:#00684A;font-weight:600;">Visited at ${escapeHtml(stop.visitedAtIst)}</div>`
                : ''
            }
          </div>`
        );
        if (onSelectStop) {
          marker.on('click', () => onSelectStop(stop.id));
        }
      });

      // Live Vehicle Marker
      const truckLat = route.currentLat || route.stops[route.currentStopIndex]?.lat || center[0];
      const truckLng = route.currentLng || route.stops[route.currentStopIndex]?.lng || center[1];
      boundsPoints.push([truckLat, truckLng]);

      const truckIcon = L.divIcon({
        className: 'nmc-truck-divicon',
        html: `<div style="padding:4px 8px;border-radius:8px;background:#0F2942;color:#FFFFFF;border:2px solid #34D399;box-shadow:0 4px 12px rgba(15,41,66,0.45);display:flex;align-items:center;gap:4px;white-space:nowrap;font-size:11px;font-weight:700;">
          <span>🚛</span><span>${escapeHtml(route.vehicleReg)}</span>
        </div>`,
        iconSize: [120, 28],
        iconAnchor: [60, 14],
      });

      const truckMarker = L.marker([truckLat, truckLng], {
        icon: truckIcon,
        zIndexOffset: 900,
      }).addTo(group);

      truckMarker.bindPopup(
        `<div style="font-family:sans-serif;min-width:180px;">
          <div style="font-weight:700;color:#0F2942;">${escapeHtml(route.vehicleReg)} (${escapeHtml(route.routeCode)})</div>
          <div style="font-size:11px;color:#475569;margin-top:2px;">Driver: ${escapeHtml(route.driverName)}</div>
          <div style="font-size:11px;color:#00684A;font-weight:600;margin-top:4px;">Speed: ${route.speedKmh} km/h · Ping: ${escapeHtml(route.lastPingIst)}</div>
        </div>`
      );
    }

    // 2. Citizen / User Live GPS Pin
    if (userLocation) {
      boundsPoints.push([userLocation.lat, userLocation.lng]);
      const userIcon = L.divIcon({
        className: 'nmc-user-divicon',
        html: `<div style="width:18px;height:18px;border-radius:9999px;background:#2563EB;border:3px solid #FFFFFF;box-shadow:0 0 0 5px rgba(37,99,235,0.28);"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      L.marker([userLocation.lat, userLocation.lng], {
        icon: userIcon,
        zIndexOffset: 800,
      })
        .addTo(group)
        .bindPopup(
          `<div style="font-family:sans-serif;font-size:12px;"><strong>Your Live GPS Location</strong><br/>${userLocation.lat.toFixed(4)}° N, ${userLocation.lng.toFixed(4)}° E</div>`
        );
    }

    // 3. Garbage Hotspots (Clusters + Radius Rings)
    hotspots.forEach((hs) => {
      boundsPoints.push([hs.latitude, hs.longitude]);
      const isSelected = hs.id === selectedHotspotId;
      const color =
        hs.severity === 'Critical'
          ? '#DC2626'
          : hs.severity === 'High'
            ? '#D97706'
            : '#0284C7';

      L.circle([hs.latitude, hs.longitude], {
        radius: hs.radiusMeters,
        color,
        weight: isSelected ? 3 : 1.5,
        fillColor: color,
        fillOpacity: isSelected ? 0.28 : 0.16,
      }).addTo(group);

      const hsIcon = L.divIcon({
        className: 'nmc-hotspot-divicon',
        html: `<div style="padding:3px 7px;border-radius:9999px;background:${color};color:#FFFFFF;border:2px solid ${
          isSelected ? '#0F2942' : '#FFFFFF'
        };font-weight:700;font-size:11px;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.25);">
          ${hs.complaintCount} · ${escapeHtml(hs.severity)}
        </div>`,
        iconSize: [86, 24],
        iconAnchor: [43, 12],
      });

      const marker = L.marker([hs.latitude, hs.longitude], {
        icon: hsIcon,
        zIndexOffset: isSelected ? 850 : 600,
      }).addTo(group);

      marker.bindPopup(
        `<div style="font-family:sans-serif;min-width:190px;">
          <div style="font-weight:700;color:#0F2942;font-size:13px;">${escapeHtml(hs.area)}</div>
          <div style="font-size:11px;color:#475569;">${escapeHtml(hs.ward)}</div>
          <div style="margin-top:6px;font-size:11px;">
            <strong>Severity:</strong> ${escapeHtml(hs.severity)}<br/>
            <strong>Complaints:</strong> ${hs.complaintCount} (${hs.activeCount} active)<br/>
            <strong>Refs:</strong> ${escapeHtml(hs.complaintRefs.join(', '))}
          </div>
        </div>`
      );

      if (onSelectHotspot) {
        marker.on('click', () => onSelectHotspot(hs.id));
      }
    });

    // 4. Individual Complaint Pins (when provided outside hotspot clusters or for task detail)
    if (complaints.length > 0) {
      complaints.forEach((c) => {
        const coords = getComplaintCoords(c);
        boundsPoints.push([coords.lat, coords.lng]);
        const pinColor =
          c.status === 'RESOLVED'
            ? '#00684A'
            : c.priority === 'High'
              ? '#DC2626'
              : '#0F2942';
        const cmpIcon = L.divIcon({
          className: 'nmc-cmp-divicon',
          html: `<div style="width:14px;height:14px;border-radius:9999px;background:${pinColor};border:2px solid #FFFFFF;box-shadow:0 2px 5px rgba(0,0,0,0.35);"></div>`,
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        });
        L.marker([coords.lat, coords.lng], { icon: cmpIcon })
          .addTo(group)
          .bindPopup(
            `<div style="font-family:sans-serif;min-width:170px;">
              <div style="font-weight:700;color:#0F2942;font-size:12px;">${escapeHtml(c.reference)}</div>
              <div style="font-size:11px;color:#334155;">${escapeHtml(c.title)}</div>
              <div style="font-size:11px;color:#64748B;margin-top:2px;">${escapeHtml(c.area)} · ${escapeHtml(c.status)}</div>
            </div>`
          );
      });
    }

    // Center / Fit View Intelligently
    if (selectedHotspotId) {
      const sel = hotspots.find((h) => h.id === selectedHotspotId);
      if (sel) {
        const key = `hs:${sel.id}`;
        if (lastViewKeyRef.current !== key) {
          lastViewKeyRef.current = key;
          map.flyTo([sel.latitude, sel.longitude], 15, { duration: 0.45 });
        }
        return;
      }
    }

    const viewKey = route
      ? `route:${route.id}`
      : hotspots.length > 0
        ? `hotspots:${hotspots.length}`
        : `cmp:${center[0].toFixed(3)},${center[1].toFixed(3)}:${zoom}`;

    if (lastViewKeyRef.current !== viewKey) {
      lastViewKeyRef.current = viewKey;
      if (boundsPoints.length >= 2) {
        map.fitBounds(L.latLngBounds(boundsPoints), { padding: [36, 36], maxZoom: 15 });
      } else {
        map.setView(center, zoom);
      }
    }
  }, [center, zoom, route, pinnedStopId, userLocation, hotspots, selectedHotspotId, complaints, onSelectHotspot, onSelectStop]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${heightClass} rounded border border-light-outline-variant overflow-hidden z-0`}
      aria-label="Interactive Nashik Municipal GIS Map"
    />
  );
};
