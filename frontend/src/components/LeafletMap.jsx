import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

function makeBadgeIcon(colorHex, label) {
  return L.divIcon({
    className: 'xitei-map-pin',
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
      <div style="background:${colorHex};color:#fff;font-size:11px;font-weight:700;padding:3px 7px;border-radius:6px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.28);white-space:nowrap;">${label}</div>
      <div style="width:10px;height:10px;background:${colorHex};border:2px solid #fff;border-radius:9999px;margin-top:2px;box-shadow:0 1px 4px rgba(0,0,0,0.35);"></div>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

/**
 * Reusable OpenStreetMap + Leaflet map component.
 * Supports:
 * - Interactive pin-picker mode (`selectable`, `markerPosition`, `onSelectCoordinates`)
 * - Live order tracking mode (`storeHub`, `destination`, `driverPosition`)
 */
const LeafletMap = ({
  center = [27.7172, 85.324],
  zoom = 14,
  heightClass = 'h-64 sm:h-72',
  selectable = false,
  markerPosition = null,
  onSelectCoordinates = null,
  storeHub = null,
  destination = null,
  driverPosition = null,
}) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle click-to-select pin in picker mode
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleClick = (e) => {
      if (selectable && typeof onSelectCoordinates === 'function') {
        onSelectCoordinates(
          Number(e.latlng.lat.toFixed(6)),
          Number(e.latlng.lng.toFixed(6))
        );
      }
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [selectable, onSelectCoordinates]);

  // Render markers and route lines
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints = [];

    if (selectable && markerPosition && markerPosition.lat != null && markerPosition.lng != null) {
      const pos = [Number(markerPosition.lat), Number(markerPosition.lng)];
      const marker = L.marker(pos, {
        draggable: true,
        icon: makeBadgeIcon('#1d4ed8', 'Drop Pin'),
      });
      marker.on('dragend', (evt) => {
        const ll = evt.target.getLatLng();
        if (typeof onSelectCoordinates === 'function') {
          onSelectCoordinates(Number(ll.lat.toFixed(6)), Number(ll.lng.toFixed(6)));
        }
      });
      marker.addTo(group);
      boundsPoints.push(pos);
      map.setView(pos, Math.max(map.getZoom(), 15));
    }

    if (storeHub?.lat != null && storeHub?.lng != null) {
      const pos = [Number(storeHub.lat), Number(storeHub.lng)];
      L.marker(pos, { icon: makeBadgeIcon('#0f172a', storeHub.label || 'Xitei Store') }).addTo(group);
      boundsPoints.push(pos);
    }

    if (destination?.lat != null && destination?.lng != null) {
      const pos = [Number(destination.lat), Number(destination.lng)];
      L.marker(pos, { icon: makeBadgeIcon('#ea580c', destination.label || 'Delivery Pin') }).addTo(group);
      boundsPoints.push(pos);
    }

    if (driverPosition?.lat != null && driverPosition?.lng != null) {
      const pos = [Number(driverPosition.lat), Number(driverPosition.lng)];
      L.marker(pos, { icon: makeBadgeIcon('#059669', driverPosition.label || 'Rider') }).addTo(group);
      boundsPoints.push(pos);
    }

    // Draw connecting route polyline if we have driver -> destination or store -> destination
    const routePts = [];
    if (driverPosition?.lat != null && driverPosition?.lng != null && destination?.lat != null && destination?.lng != null) {
      routePts.push(
        [Number(driverPosition.lat), Number(driverPosition.lng)],
        [Number(destination.lat), Number(destination.lng)]
      );
    } else if (storeHub?.lat != null && storeHub?.lng != null && destination?.lat != null && destination?.lng != null) {
      routePts.push(
        [Number(storeHub.lat), Number(storeHub.lng)],
        [Number(destination.lat), Number(destination.lng)]
      );
    }

    let aborted = false;
    if (routePts.length === 2) {
      // Fallback dashed straight guide shown immediately, upgraded by OSRM road route when reachable
      const fallbackLine = L.polyline(routePts, {
        color: '#2563eb',
        weight: 3,
        opacity: 0.55,
        dashArray: '6, 8',
      }).addTo(group);

      const [from, to] = routePts;
      fetch(
        `https://router.project-osrm.org/route/v1/driving/${from[1]},${from[0]};${to[1]},${to[0]}?overview=full&geometries=geojson`
      )
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (aborted || !json?.routes?.[0]?.geometry?.coordinates) return;
          const roadCoords = json.routes[0].geometry.coordinates.map(([lng, lat]) => [lat, lng]);
          fallbackLine.remove();
          L.polyline(roadCoords, {
            color: '#1d4ed8',
            weight: 4,
            opacity: 0.85,
          }).addTo(group);
        })
        .catch(() => {});
    }

    if (!selectable && boundsPoints.length >= 2) {
      map.fitBounds(boundsPoints, { padding: [45, 45], maxZoom: 15 });
    } else if (!selectable && boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 14);
    }

    return () => {
      aborted = true;
    };
  }, [selectable, markerPosition, storeHub, destination, driverPosition, onSelectCoordinates]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${heightClass} rounded-md border border-slate-200 overflow-hidden z-0 bg-slate-100`}
    />
  );
};

export default LeafletMap;
