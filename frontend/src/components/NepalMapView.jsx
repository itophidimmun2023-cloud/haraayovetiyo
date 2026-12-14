import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair } from 'lucide-react';
import { getDistrictCoordinates } from '../data/nepalLocations.js';

export const NepalMapView = ({
  reports = [],
  center = [28.3949, 84.124],
  zoom = 7,
  heightClass = 'h-72 sm:h-80',
  pickerMode = false,
  selectedLat,
  selectedLng,
  onSelectCoordinates,
}) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const hasSelectedCoordinates =
      typeof selectedLat === 'number' &&
      Number.isFinite(selectedLat) &&
      typeof selectedLng === 'number' &&
      Number.isFinite(selectedLng);
    const map = L.map(el, {
      center: hasSelectedCoordinates ? [selectedLat, selectedLng] : center,
      zoom: hasSelectedCoordinates ? 13 : zoom,
      scrollWheelZoom: false,
    });

    // Free OpenStreetMap tiles with automatic free CartoDB Voyager fallback
    const osmLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    });

    let switchedToFallback = false;
    osmLayer.on('tileerror', () => {
      if (switchedToFallback) return;
      switchedToFallback = true;
      map.removeLayer(osmLayer);
      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OpenStreetMap &copy; CARTO',
        subdomains: 'abcd',
        maxZoom: 19,
      }).addTo(map);
    });

    osmLayer.addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(el);
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 200);

    return () => {
      window.clearTimeout(timer);
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleMapClick = (e) => {
      if (pickerMode && onSelectCoordinates) {
        const lat = Math.round(e.latlng.lat * 10000) / 10000;
        const lng = Math.round(e.latlng.lng * 10000) / 10000;
        onSelectCoordinates(lat, lng);
      }
    };

    map.on('click', handleMapClick);
    return () => {
      map.off('click', handleMapClick);
    };
  }, [pickerMode, onSelectCoordinates]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (pickerMode) {
      if (
        typeof selectedLat === 'number' &&
        Number.isFinite(selectedLat) &&
        typeof selectedLng === 'number' &&
        Number.isFinite(selectedLng)
      ) {
        L.circleMarker([selectedLat, selectedLng], {
          radius: 10,
          color: '#FFFFFF',
          fillColor: '#2457C5',
          fillOpacity: 0.95,
          weight: 3,
        })
          .bindPopup(`Selected Pin: ${selectedLat}, ${selectedLng}`)
          .addTo(group);
        map.setView([selectedLat, selectedLng], Math.max(map.getZoom(), 12));
      }
      return;
    }

    const bounds = [];
    for (const r of reports) {
      if (r.hideExactLocation) continue;
      const hasCoordinates =
        typeof r.lat === 'number' &&
        Number.isFinite(r.lat) &&
        typeof r.lng === 'number' &&
        Number.isFinite(r.lng);
      const fallback = hasCoordinates ? null : getDistrictCoordinates(r.district);
      const lat = typeof r.lat === 'number' ? r.lat : fallback?.lat;
      const lng = typeof r.lng === 'number' ? r.lng : fallback?.lng;
      if (typeof lat !== 'number' || typeof lng !== 'number') continue;

      bounds.push([lat, lng]);
      const color =
        r.type === 'LOST'
          ? '#D97706'
          : r.type === 'FOUND'
          ? '#13A89E'
          : r.type === 'MISSING_PERSON'
          ? '#DC2626'
          : '#2457C5';
      const marker = L.circleMarker([lat, lng], {
        radius: 8,
        color: '#FFFFFF',
        fillColor: color,
        fillOpacity: 0.92,
        weight: 2,
      });
      const safeTitle = String(r.title || '').replace(/[<>&"]/g, '');
      const safeLoc = `${r.localLevel || ''}, ${r.district}`.replace(/[<>&"]/g, '');
      marker.bindPopup(
        `<div style="min-width:170px">
          <div style="font-size:11px;font-weight:700;color:${color}">${r.type} · ${r.reportCode}</div>
          <div style="font-size:13px;font-weight:600;margin:3px 0">${safeTitle}</div>
          <div style="font-size:12px;color:#475569">${safeLoc}</div>
          <a href="/reports/${encodeURIComponent(r.id)}" style="display:inline-block;margin-top:6px;font-size:12px;color:#2457C5;font-weight:600">View Details &rarr;</a>
        </div>`
      );
      marker.addTo(group);
    }

    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [32, 32], maxZoom: 12 });
    }
  }, [reports, pickerMode, selectedLat, selectedLng]);

  const handleUseMyLocation = () => {
    if (!onSelectCoordinates) return;
    if (!navigator.geolocation) {
      setGeoError('GPS location is not supported in this browser.');
      return;
    }
    setLocating(true);
    setGeoError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Math.round(pos.coords.latitude * 10000) / 10000;
        const lng = Math.round(pos.coords.longitude * 10000) / 10000;
        onSelectCoordinates(lat, lng);
        setLocating(false);
      },
      () => {
        setGeoError('Unable to read GPS location. Tap anywhere on the map to place a pin.');
        setLocating(false);
      },
      { timeout: 8000 }
    );
  };

  return (
    <div className="space-y-2">
      {pickerMode && onSelectCoordinates && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={locating}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-[#17233D] hover:bg-slate-50"
          >
            <Crosshair className="w-3.5 h-3.5 text-[#13A89E]" />
            <span>{locating ? 'Locating...' : 'Use My Current Location'}</span>
          </button>
          {geoError && <span className="text-xs text-amber-700">{geoError}</span>}
        </div>
      )}
      <div
        ref={containerRef}
        style={{ minHeight: '220px' }}
        className={`w-full ${heightClass} rounded-xl border border-slate-200 overflow-hidden bg-slate-100`}
      />
    </div>
  );
};
