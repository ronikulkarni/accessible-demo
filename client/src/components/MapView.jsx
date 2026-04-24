import { useEffect, useRef } from 'react';
import L from 'leaflet';

export default function MapView({
  center,
  places = [],
  onMarkerClick,
  fitTo,
  route,
  hints = [],
  onMapClick,
  draftPoint,
  adding = false
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const hintMarkersRef = useRef([]);
  const routeLineRef = useRef(null);
  const draftMarkerRef = useRef(null);

  // Keep the latest onMapClick in a ref so the Leaflet listener (attached once) uses fresh logic.
  const onMapClickRef = useRef(onMapClick);
  useEffect(() => {
    onMapClickRef.current = onMapClick;
  }, [onMapClick]);

  // Initialize map once
  useEffect(() => {
    if (mapRef.current) return;

    const map = L.map(containerRef.current, { zoomControl: true }).setView(
      [center.lat, center.lng],
      14
    );
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    // Attach a single click listener; it calls the latest onMapClick via ref
    map.on('click', (e) => {
      if (typeof onMapClickRef.current === 'function') {
        onMapClickRef.current([e.latlng.lat, e.latlng.lng]);
      }
    });

    // Ensure proper sizing so clicks register across the whole viewport
    setTimeout(() => map.invalidateSize(), 0);

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [center.lat, center.lng]);

  // Keep view in sync with center changes
  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.setView([center.lat, center.lng]);
  }, [center.lat, center.lng]);

  // Render place markers
  useEffect(() => {
    if (!mapRef.current) return;

    // Clear previous
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const icon = (html) => L.divIcon({ className: '', html, iconSize: [24, 24] });
    const style = (c, bg, bd) =>
      `display:inline-block;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:700;color:${c};background:${bg};border:1px solid ${bd}`;

    places.forEach((p) => {
      const a = p.accessibility || {};
      const full = a.entrance_step_free && a.elevator_available && a.restroom_accessible;
      const any = a.entrance_step_free || a.elevator_available || a.restroom_accessible;
      const level = full ? 'ok' : any ? 'partial' : 'na';

      const html =
        level === 'ok'
          ? `<span style="${style('#57d49e','#183d28','#2ea04355')}">✓</span>`
          : level === 'partial'
          ? `<span style="${style('#ffdd78','#332b10','#f1a20855')}">≈</span>`
          : `<span style="${style('#ff9f9a','#3a1716','#e5534b55')}">•</span>`;

      const m = L.marker([p.lat, p.lng], { icon: icon(html), title: p.name }).addTo(
        mapRef.current
      );
      if (onMarkerClick) m.on('click', () => onMarkerClick(p));
      markersRef.current.push(m);
    });
  }, [places, onMarkerClick]);

  // Route + hints
  useEffect(() => {
    if (!mapRef.current) return;

    // Clear old route
    if (routeLineRef.current) {
      routeLineRef.current.remove();
      routeLineRef.current = null;
    }
    // Clear old hints
    hintMarkersRef.current.forEach((m) => m.remove());
    hintMarkersRef.current = [];

    // Draw new route if provided
    if (route && route.from && route.to) {
      routeLineRef.current = L.polyline([route.from, route.to], {
        color: '#2ea043',
        weight: 5,
        opacity: 0.9
      }).addTo(mapRef.current);
      mapRef.current.fitBounds(routeLineRef.current.getBounds(), { padding: [50, 50] });
    }

    // Draw hint markers
    (hints || []).forEach((h) => {
      const mk = L.marker([h.lat, h.lng]).addTo(mapRef.current).bindTooltip(h.text || '');
      hintMarkersRef.current.push(mk);
    });
  }, [route, hints]);

  // Draft (new place) marker
  useEffect(() => {
    if (!mapRef.current) return;

    if (draftMarkerRef.current) {
      draftMarkerRef.current.remove();
      draftMarkerRef.current = null;
    }

    if (draftPoint && draftPoint.length === 2) {
      draftMarkerRef.current = L.marker(draftPoint)
        .addTo(mapRef.current)
        .bindTooltip('New place here');
    }
  }, [draftPoint]);

  // Fit to bounds when requested
  useEffect(() => {
    if (!mapRef.current || !fitTo || !fitTo.length) return;
    mapRef.current.fitBounds(L.latLngBounds(fitTo), { padding: [40, 40] });
  }, [fitTo]);

  return (
    <div
      ref={containerRef}
      style={{ width: '100%', height: '100%', cursor: adding ? 'crosshair' : 'grab' }}
      role="region"
      aria-label="Map view"
    />
  );
}
