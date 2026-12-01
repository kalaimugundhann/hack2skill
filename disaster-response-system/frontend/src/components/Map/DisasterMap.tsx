import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  DetectionRecord,
  EmergencyResource,
  Mission,
  RoadStatusItem,
} from '../../types';

interface DisasterMapProps {
  centerLat: number;
  centerLon: number;
  zoom?: number;
  heightClass?: string;
  missions?: Mission[];
  detections: DetectionRecord[];
  resources: EmergencyResource[];
  roads?: RoadStatusItem[];
  showFloodZones?: boolean;
  showResources?: boolean;
  showRoads?: boolean;
  onSelectMission?: (missionId: string) => void;
}

const CLASS_STYLE: Record<string, { bg: string; label: string }> = {
  person: { bg: '#EF4444', label: 'P' },
  vehicle: { bg: '#F59E0B', label: 'V' },
  building: { bg: '#2563EB', label: 'B' },
  flooded_region: { bg: '#0284C7', label: 'F' },
  damaged_infrastructure: { bg: '#EA580C', label: 'D' },
  affected_area: { bg: '#7C3AED', label: 'A' },
};

const RESOURCE_STYLE: Record<string, { bg: string; label: string }> = {
  hospital: { bg: '#059669', label: 'H+' },
  shelter: { bg: '#0D9488', label: 'SH' },
  rescue_team: { bg: '#F97316', label: 'NR' },
  helipad: { bg: '#4F46E5', label: 'HP' },
  supply_depot: { bg: '#475569', label: 'SD' },
};

export const DisasterMap: React.FC<DisasterMapProps> = ({
  centerLat,
  centerLon,
  zoom = 14,
  heightClass = 'h-[420px]',
  missions = [],
  detections,
  resources,
  roads = [],
  showFloodZones = true,
  showResources = true,
  showRoads = true,
  onSelectMission,
}) => {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const [baseLayer, setBaseLayer] = useState<'osm' | 'satellite'>('osm');
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  useEffect(() => {
    if (!mapRef.current || leafletMapRef.current) return;
    const map = L.map(mapRef.current, {
      center: [centerLat, centerLon],
      zoom,
      zoomControl: true,
    });

    tileLayerRef.current = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    leafletMapRef.current = map;

    return () => {
      map.remove();
      leafletMapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = leafletMapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    tileLayerRef.current =
      baseLayer === 'osm'
        ? L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap contributors',
            maxZoom: 19,
          }).addTo(map)
        : L.tileLayer(
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
            {
              attribution: '&copy; Esri World Imagery',
              maxZoom: 19,
            }
          ).addTo(map);
  }, [baseLayer]);

  useEffect(() => {
    const map = leafletMapRef.current;
    if (!map) return;
    map.setView([centerLat, centerLon], zoom, { animate: true });
  }, [centerLat, centerLon, zoom]);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    // 1. Mission perimeter & GeoJSON-style flood zones
    if (showFloodZones) {
      const floodPoly: GeoJSON.FeatureCollection = {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: { name: 'Primary Flood / Impact Corridor (Estimated)' },
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [centerLon - 0.0065, centerLat - 0.003],
                  [centerLon + 0.0065, centerLat - 0.003],
                  [centerLon + 0.0075, centerLat + 0.004],
                  [centerLon - 0.0055, centerLat + 0.0045],
                  [centerLon - 0.0065, centerLat - 0.003],
                ],
              ],
            },
          },
        ],
      };

      L.geoJSON(floodPoly, {
        style: {
          color: '#0284C7',
          weight: 2,
          dashArray: '5, 5',
          fillColor: '#38BDF8',
          fillOpacity: 0.22,
        },
      })
        .bindPopup('<b>Estimated Impact / Flood Zone</b><br/>GeoJSON Overlay (Demo/Estimated)')
        .addTo(group);
    }

    // 2. Mission center markers (when browsing all missions)
    missions.forEach((m) => {
      const marker = L.circleMarker([m.center_lat, m.center_lon], {
        radius: 9,
        color: '#0A1628',
        weight: 2,
        fillColor: m.severity === 'Critical' ? '#DC2626' : '#F97316',
        fillOpacity: 0.85,
      });
      marker.bindPopup(
        `<div class="text-xs"><b>${m.mission_code}</b>: ${m.title}<br/>Type: ${m.disaster_type} | Severity: <b>${m.severity}</b><br/>Area: ${m.affected_area_sq_km} sq km</div>`
      );
      if (onSelectMission) {
        marker.on('click', () => onSelectMission(m.id));
      }
      marker.addTo(group);
    });

    // 3. Road Network Status polylines
    if (showRoads) {
      roads.forEach((rd) => {
        const color = rd.status === 'accessible' ? '#10B981' : rd.status === 'partially_blocked' ? '#F59E0B' : '#DC2626';
        L.polyline(rd.coordinates, {
          color,
          weight: 5,
          opacity: 0.85,
          dashArray: rd.status === 'accessible' ? undefined : '8, 6',
        })
          .bindPopup(
            `<div class="text-xs"><b>${rd.road_name}</b><br/>Status: <b>${rd.status.replace(/_/g, ' ')}</b><br/>${rd.notes}</div>`
          )
          .addTo(group);
      });
    }

    // 4. Georeferenced Detection Markers
    detections.forEach((det) => {
      if (det.latitude == null || det.longitude == null) return;
      const st = CLASS_STYLE[det.object_class] || { bg: '#64748B', label: 'O' };
      const icon = L.divIcon({
        className: '',
        html: `<div class="drishti-marker-pin ${det.risk_level === 'Critical' ? 'pulse-critical' : ''}" style="width:28px;height:28px;background:${st.bg};">${st.label}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      const marker = L.marker([det.latitude, det.longitude], { icon });
      marker.bindPopup(
        `<div class="text-xs space-y-1">
          <div class="font-bold text-slate-900">${det.object_code} — ${det.object_class.replace(/_/g, ' ')}</div>
          <div>Confidence: <b>${Math.round(det.confidence * 100)}%</b> | Risk: <b>${det.risk_level}</b></div>
          <div>Coords: ${det.latitude.toFixed(5)}, ${det.longitude.toFixed(5)}</div>
          <div>Location Source: <i>${det.location_source}</i></div>
          <div>Uncertainty: ±${det.positional_uncertainty_m ?? 'N/A'} m</div>
          ${det.is_demo_prediction ? '<div style="color:#EA580C;font-weight:600;">Demo / Simulated Prediction</div>' : ''}
        </div>`
      );
      marker.addTo(group);
    });

    // 5. Emergency Resources (Hospitals, Shelters, NDRF Teams)
    if (showResources) {
      resources.forEach((res) => {
        const st = RESOURCE_STYLE[res.resource_type] || { bg: '#059669', label: 'R' };
        const icon = L.divIcon({
          className: '',
          html: `<div class="drishti-marker-pin" style="width:30px;height:30px;border-radius:8px;background:${st.bg};">${st.label}</div>`,
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        });
        L.marker([res.latitude, res.longitude], { icon })
          .bindPopup(
            `<div class="text-xs space-y-1">
              <div class="font-bold">${res.name}</div>
              <div>Type: ${res.resource_type.replace(/_/g, ' ').toUpperCase()}</div>
              <div>Available Units / Beds: <b>${res.available_units} / ${res.capacity}</b></div>
              <div>Contact: ${res.contact_info || 'Command Radio'}</div>
            </div>`
          )
          .addTo(group);
      });
    }
  }, [centerLat, centerLon, missions, detections, resources, roads, showFloodZones, showResources, showRoads, onSelectMission]);

  return (
    <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
      <div className="absolute top-3 right-3 z-[400] flex items-center gap-1 bg-white/95 backdrop-blur rounded-lg shadow border border-slate-200 p-1">
        <button
          onClick={() => setBaseLayer('osm')}
          className={`px-2.5 py-1 rounded text-xs font-semibold ${
            baseLayer === 'osm' ? 'bg-navy-900 text-white' : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          OSM Street
        </button>
        <button
          onClick={() => setBaseLayer('satellite')}
          className={`px-2.5 py-1 rounded text-xs font-semibold ${
            baseLayer === 'satellite' ? 'bg-navy-900 text-white' : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          Satellite
        </button>
      </div>
      <div ref={mapRef} className={`w-full ${heightClass}`} />
    </div>
  );
};
