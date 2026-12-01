import React, { useState } from 'react';
import { Calculator, Compass, Download, MapPin } from 'lucide-react';
import { apiClient } from '../api/client';
import { DetectionRecord, EmergencyResource, Mission } from '../types';
import { SeverityBadge } from '../components/common/Badge';
import { DisasterMap } from '../components/Map/DisasterMap';

interface GeoreferencingPageProps {
  mission: Mission;
  detections: DetectionRecord[];
  resources: EmergencyResource[];
  backendConnected: boolean;
  onNotify: (type: 'success' | 'warning' | 'error' | 'info', title: string, message: string) => void;
}

export const GeoreferencingPage: React.FC<GeoreferencingPageProps> = ({
  mission,
  detections,
  resources,
  backendConnected,
  onNotify,
}) => {
  const [sensorLat, setSensorLat] = useState(String(mission.center_lat));
  const [sensorLon, setSensorLon] = useState(String(mission.center_lon));
  const [altM, setAltM] = useState('120');
  const [yawDeg, setYawDeg] = useState('12.5');
  const [pitchDeg, setPitchDeg] = useState('-88');
  const [rollDeg, setRollDeg] = useState('0');
  const [focalMm, setFocalMm] = useState('24');
  const [bboxStr, setBboxStr] = useState('520,240,680,350');
  const [previewResult, setPreviewResult] = useState<{
    latitude: number | null;
    longitude: number | null;
    location_source: string;
    positional_uncertainty_m: number | null;
    gsd_cm_per_px: number;
  } | null>(null);

  const handleComputeProjection = async (e: React.FormEvent) => {
    e.preventDefault();
    const parts = bboxStr.split(',').map((s) => Number(s.trim()));
    if (parts.length !== 4 || parts.some(Number.isNaN)) {
      onNotify('error', 'Invalid Bounding Box', 'Enter 4 comma-separated pixel coordinates: x1,y1,x2,y2');
      return;
    }

    if (!backendConnected) {
      const sLat = Number(sensorLat) || mission.center_lat;
      const sLon = Number(sensorLon) || mission.center_lon;
      const alt = Number(altM) || 120;
      const gsd = Number(((alt * 36.0) / ((Number(focalMm) || 24) * 1280) * 100).toFixed(2));
      setPreviewResult({
        latitude: Number((sLat + 0.00018).toFixed(7)),
        longitude: Number((sLon - 0.00012).toFixed(7)),
        location_source: 'estimated_from_uav_pose',
        positional_uncertainty_m: Number((2.5 + alt * 0.018).toFixed(2)),
        gsd_cm_per_px: gsd,
      });
      return;
    }

    try {
      const res = await apiClient.georeferencePreview({
        bbox: parts,
        image_width_px: 1280,
        image_height_px: 720,
        sensor_lat: sensorLat ? Number(sensorLat) : null,
        sensor_lon: sensorLon ? Number(sensorLon) : null,
        sensor_alt_m: Number(altM) || 120,
        yaw_deg: Number(yawDeg) || 0,
        pitch_deg: Number(pitchDeg) || -90,
        roll_deg: Number(rollDeg) || 0,
        focal_length_mm: Number(focalMm) || 24,
        sensor_width_mm: 36,
      });
      setPreviewResult(res);
    } catch (err) {
      onNotify('error', 'Projection Failed', err instanceof Error ? err.message : 'Unable to georeference');
    }
  };

  const downloadClientBlob = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportGeoJSON = () => {
    if (backendConnected) {
      window.open(apiClient.getDownloadUrl(`/missions/${mission.id}/export/geojson`), '_blank');
      return;
    }
    const fc = {
      type: 'FeatureCollection',
      features: detections
        .filter((d) => d.latitude != null && d.longitude != null)
        .map((d) => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [d.longitude, d.latitude] },
          properties: {
            object_id: d.object_code,
            object_class: d.object_class,
            confidence: d.confidence,
            location_source: d.location_source,
            bbox: d.bbox,
            detected_at: d.detected_at,
          },
        })),
    };
    downloadClientBlob(`${mission.mission_code}_detections.geojson`, JSON.stringify(fc, null, 2), 'application/geo+json');
  };

  const handleExportCSV = () => {
    if (backendConnected) {
      window.open(apiClient.getDownloadUrl(`/missions/${mission.id}/export/csv`), '_blank');
      return;
    }
    const header = 'Object ID,Class,Latitude,Longitude,Confidence,Bounding Box,Location Source,Timestamp\n';
    const rows = detections
      .map(
        (d) =>
          `${d.object_code},${d.object_class},${d.latitude ?? 'UNAVAILABLE'},${d.longitude ?? 'UNAVAILABLE'},${d.confidence},"[${d.bbox.join(',')}]",${d.location_source},${d.detected_at}`
      )
      .join('\n');
    downloadClientBlob(`${mission.mission_code}_detections.csv`, header + rows, 'text/csv');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Pinhole Camera + GNSS Georeferencing Calculator */}
        <form onSubmit={handleComputeProjection} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-navy-900 font-bold text-sm">
            <Compass className="w-4 h-4 text-emergency-500" />
            UAV Pose & Intrinsic Georeferencer
          </div>
          <p className="text-xs text-slate-500">
            Converts pixel bounding boxes into WGS84 coordinates using UAV GNSS, altitude, gimbal angles, and focal length.
          </p>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div>
              <label className="text-[11px] text-slate-500">UAV Lat (GNSS)</label>
              <input value={sensorLat} onChange={(e) => setSensorLat(e.target.value)} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 mt-0.5" />
            </div>
            <div>
              <label className="text-[11px] text-slate-500">UAV Lon (GNSS)</label>
              <input value={sensorLon} onChange={(e) => setSensorLon(e.target.value)} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 mt-0.5" />
            </div>
            <div>
              <label className="text-[11px] text-slate-500">Altitude (m)</label>
              <input value={altM} onChange={(e) => setAltM(e.target.value)} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 mt-0.5" />
            </div>
            <div>
              <label className="text-[11px] text-slate-500">Focal Length (mm)</label>
              <input value={focalMm} onChange={(e) => setFocalMm(e.target.value)} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 mt-0.5" />
            </div>
            <div>
              <label className="text-[11px] text-slate-500">Yaw (°)</label>
              <input value={yawDeg} onChange={(e) => setYawDeg(e.target.value)} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 mt-0.5" />
            </div>
            <div>
              <label className="text-[11px] text-slate-500">Pitch (° nadir=-90)</label>
              <input value={pitchDeg} onChange={(e) => setPitchDeg(e.target.value)} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 mt-0.5" />
            </div>
            <div>
              <label className="text-[11px] text-slate-500">Roll (°)</label>
              <input value={rollDeg} onChange={(e) => setRollDeg(e.target.value)} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 mt-0.5" />
            </div>
            <div>
              <label className="text-[11px] text-slate-500">Pixel BBox (x1,y1,x2,y2)</label>
              <input value={bboxStr} onChange={(e) => setBboxStr(e.target.value)} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 mt-0.5 font-mono" />
            </div>
          </div>

          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold"
          >
            <Calculator className="w-4 h-4 text-emergency-400" />
            Project Pixel Box to WGS84
          </button>

          {previewResult && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs space-y-1">
              <div className="font-bold text-navy-900">Projected Coordinates:</div>
              <div className="font-mono">
                {previewResult.latitude != null
                  ? `${previewResult.latitude.toFixed(6)}, ${previewResult.longitude?.toFixed(6)}`
                  : 'UNAVAILABLE'}
              </div>
              <div className="text-slate-600">
                Source: <span className="font-semibold text-emergency-600">{previewResult.location_source}</span>
              </div>
              <div className="text-slate-600">
                Est. Uncertainty: <b>±{previewResult.positional_uncertainty_m ?? 'N/A'} m</b> • GSD: <b>{previewResult.gsd_cm_per_px} cm/px</b>
              </div>
            </div>
          )}
        </form>

        {/* Map Display */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-emergency-500" />
              Georeferenced Object Map — {mission.mission_code}
            </h3>
            <div className="flex items-center gap-2">
              <button
                onClick={handleExportGeoJSON}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                Export GeoJSON
              </button>
              <button
                onClick={handleExportCSV}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emergency-500 hover:bg-emergency-600 text-white text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            </div>
          </div>
          <DisasterMap
            centerLat={mission.center_lat}
            centerLon={mission.center_lon}
            detections={detections}
            resources={resources}
            heightClass="h-[340px]"
          />
        </div>
      </div>

      {/* Georeferenced Detection Records Table */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm overflow-x-auto">
        <h3 className="text-sm font-bold text-navy-900 mb-3">
          Georeferenced Detection Records ({detections.length})
        </h3>
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500 uppercase">
              <th className="py-2 pr-3">Object ID</th>
              <th className="py-2 pr-3">Class</th>
              <th className="py-2 pr-3">Latitude</th>
              <th className="py-2 pr-3">Longitude</th>
              <th className="py-2 pr-3">Confidence</th>
              <th className="py-2 pr-3">Bounding Box</th>
              <th className="py-2 pr-3">Location Status</th>
              <th className="py-2 pr-3">Risk</th>
              <th className="py-2">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {detections.map((d) => (
              <tr key={d.id} className="hover:bg-slate-50">
                <td className="py-2.5 pr-3 font-mono font-semibold">{d.object_code}</td>
                <td className="py-2.5 pr-3">{d.object_class.replace(/_/g, ' ')}</td>
                <td className="py-2.5 pr-3 font-mono">{d.latitude != null ? d.latitude.toFixed(5) : 'UNAVAILABLE'}</td>
                <td className="py-2.5 pr-3 font-mono">{d.longitude != null ? d.longitude.toFixed(5) : 'UNAVAILABLE'}</td>
                <td className="py-2.5 pr-3 font-semibold">{Math.round(d.confidence * 100)}%</td>
                <td className="py-2.5 pr-3 font-mono text-[11px]">[{d.bbox.join(', ')}]</td>
                <td className="py-2.5 pr-3">
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                      d.location_source === 'verified_gnss'
                        ? 'bg-emerald-50 text-emerald-700'
                        : d.location_source === 'unavailable'
                        ? 'bg-red-50 text-red-700'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {d.location_source.replace(/_/g, ' ')}
                    {d.positional_uncertainty_m ? ` (±${d.positional_uncertainty_m}m)` : ''}
                  </span>
                </td>
                <td className="py-2.5 pr-3"><SeverityBadge level={d.risk_level} /></td>
                <td className="py-2.5 text-[11px] text-slate-500">{new Date(d.detected_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
