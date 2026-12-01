import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, FileVideo, Image as ImageIcon, Satellite, UploadCloud } from 'lucide-react';
import { apiClient } from '../api/client';
import { DetectionRecord, MediaAnalysisResponse, MediaType, Mission } from '../types';
import { SeverityBadge } from '../components/common/Badge';

interface MediaAnalysisPageProps {
  mission: Mission;
  backendConnected: boolean;
  onAnalysisComplete: (res: MediaAnalysisResponse) => void;
  onNotify: (type: 'success' | 'warning' | 'error' | 'info', title: string, message: string) => void;
}

export const MediaAnalysisPage: React.FC<MediaAnalysisPageProps> = ({
  mission,
  backendConnected,
  onAnalysisComplete,
  onNotify,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<MediaType>('uav_image');
  const [sensorLat, setSensorLat] = useState<string>(String(mission.center_lat));
  const [sensorLon, setSensorLon] = useState<string>(String(mission.center_lon));
  const [sensorAlt, setSensorAlt] = useState<string>('120');
  const [yawDeg, setYawDeg] = useState<string>('0');
  const [pitchDeg, setPitchDeg] = useState<string>('-90');
  const [focalMm, setFocalMm] = useState<string>('24');
  const [piiRedacted, setPiiRedacted] = useState<boolean>(true);
  const [progress, setProgress] = useState<number>(0);
  const [analyzing, setAnalyzing] = useState<boolean>(false);
  const [result, setResult] = useState<MediaAnalysisResponse | null>(null);

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const lower = f.name.toLowerCase();
    if (!lower.endsWith('.jpg') && !lower.endsWith('.jpeg') && !lower.endsWith('.png') && !lower.endsWith('.mp4')) {
      onNotify('error', 'Invalid Format', 'Please select a JPG, PNG, or MP4 file.');
      return;
    }
    setSelectedFile(f);
    setResult(null);
    setProgress(0);
    if (lower.endsWith('.mp4')) {
      setMediaType('uav_video');
    }
    setPreviewUrl(URL.createObjectURL(f));
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      onNotify('warning', 'No Media Selected', 'Choose a satellite image, UAV image, or MP4 video first.');
      return;
    }

    setAnalyzing(true);
    setProgress(15);

    if (!backendConnected) {
      // Explicit client-side demo simulation when backend is offline
      setTimeout(() => setProgress(55), 350);
      setTimeout(() => {
        const now = new Date().toISOString();
        const demoDets: DetectionRecord[] = [
          { id: 'sim-1', object_code: 'OBJ-SIM-01', mission_id: mission.id, object_class: 'flooded_region', confidence: 0.84, bbox: [40, 220, 720, 580], frame_index: 0, latitude: mission.center_lat - 0.0005, longitude: mission.center_lon + 0.0004, location_source: 'estimated_from_uav_pose', positional_uncertainty_m: 6.2, risk_level: 'Critical', is_demo_prediction: true, detected_at: now },
          { id: 'sim-2', object_code: 'OBJ-SIM-02', mission_id: mission.id, object_class: 'person', confidence: 0.86, bbox: [210, 175, 255, 240], frame_index: 0, latitude: mission.center_lat + 0.0003, longitude: mission.center_lon - 0.0004, location_source: 'estimated_from_uav_pose', positional_uncertainty_m: 4.8, risk_level: 'Critical', is_demo_prediction: true, detected_at: now },
          { id: 'sim-3', object_code: 'OBJ-SIM-03', mission_id: mission.id, object_class: 'vehicle', confidence: 0.81, bbox: [380, 310, 495, 375], frame_index: 0, latitude: mission.center_lat - 0.0002, longitude: mission.center_lon + 0.0007, location_source: 'estimated_from_uav_pose', positional_uncertainty_m: 5.1, risk_level: 'High', is_demo_prediction: true, detected_at: now },
          { id: 'sim-4', object_code: 'OBJ-SIM-04', mission_id: mission.id, object_class: 'building', confidence: 0.89, bbox: [540, 110, 740, 260], frame_index: 0, latitude: mission.center_lat + 0.0008, longitude: mission.center_lon + 0.0009, location_source: 'estimated_from_uav_pose', positional_uncertainty_m: 4.4, risk_level: 'High', is_demo_prediction: true, detected_at: now },
        ];
        const simRes: MediaAnalysisResponse = {
          media: {
            id: 'sim-media',
            mission_id: mission.id,
            filename: selectedFile.name,
            media_type: mediaType,
            mime_type: selectedFile.type || 'image/jpeg',
            file_url: previewUrl || '',
            annotated_url: previewUrl || '',
            width_px: 1280,
            height_px: 720,
            frame_count: 1,
            sensor_lat: Number(sensorLat) || mission.center_lat,
            sensor_lon: Number(sensorLon) || mission.center_lon,
            sensor_alt_m: Number(sensorAlt) || 120,
            yaw_deg: Number(yawDeg) || 0,
            pitch_deg: Number(pitchDeg) || -90,
            roll_deg: 0,
            focal_length_mm: Number(focalMm) || 24,
            sensor_width_mm: 36,
            gsd_cm_per_px: 14.06,
            processing_status: 'completed',
            inference_mode: 'offline_browser_demo_simulated',
            processing_time_ms: 48.0,
            pii_redacted: piiRedacted,
            created_at: now,
          },
          detections: demoDets,
          class_counts: { flooded_region: 1, person: 1, vehicle: 1, building: 1 },
          is_demo_mode: true,
          inference_notice: 'OFFLINE BROWSER DEMO: Simulated sample bounding boxes shown because FastAPI backend is not connected.',
        };
        setProgress(100);
        setAnalyzing(false);
        setResult(simRes);
        onAnalysisComplete(simRes);
        onNotify('info', 'Offline Demo Analysis', 'Displayed simulated sample detections (backend offline).');
      }, 900);
      return;
    }

    try {
      const fd = new FormData();
      fd.append('mission_id', mission.id);
      fd.append('media_type', mediaType);
      if (sensorLat) fd.append('sensor_lat', sensorLat);
      if (sensorLon) fd.append('sensor_lon', sensorLon);
      if (sensorAlt) fd.append('sensor_alt_m', sensorAlt);
      fd.append('yaw_deg', yawDeg || '0');
      fd.append('pitch_deg', pitchDeg || '-90');
      fd.append('focal_length_mm', focalMm || '24');
      fd.append('pii_redacted', String(piiRedacted));
      fd.append('file', selectedFile);

      const res = await apiClient.uploadMediaWithProgress(fd, (pct) => setProgress(pct));
      setResult(res);
      onAnalysisComplete(res);
      onNotify('success', 'Media Analyzed', `Extracted ${res.detections.length} detection(s) for ${mission.mission_code}.`);
    } catch (err) {
      onNotify('error', 'Upload Failed', err instanceof Error ? err.message : 'Unable to process media');
    } finally {
      setAnalyzing(false);
    }
  };

  const isVideo = mediaType === 'uav_video' || selectedFile?.name.toLowerCase().endsWith('.mp4');

  return (
    <div className="space-y-6">
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-emergency-600 shrink-0 mt-0.5" />
        <div className="text-xs text-amber-950">
          <span className="font-bold">Transparency & Demo Mode Notice:</span> When trained YOLO model weights are not mounted on the server, the pipeline executes in{' '}
          <span className="font-semibold">clearly labeled Demo Mode</span> (OpenCV color/edge extraction + sample targets) and tags every prediction with <code>is_demo_prediction: true</code>.
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Upload & Sensor Parameters Form */}
        <form onSubmit={handleAnalyze} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-navy-900 font-bold text-sm">
            <Satellite className="w-4 h-4 text-emergency-500" />
            Upload Satellite / UAV Media
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Media Source Type</label>
            <select
              value={mediaType}
              onChange={(e) => setMediaType(e.target.value as MediaType)}
              className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2"
            >
              <option value="uav_image">UAV / Drone Image (JPG / PNG)</option>
              <option value="satellite_image">Satellite Imagery (JPG / PNG)</option>
              <option value="uav_video">UAV Disaster Video (MP4)</option>
            </select>
          </div>

          <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-emergency-500 rounded-xl p-5 cursor-pointer bg-slate-50 transition-colors">
            <UploadCloud className="w-8 h-8 text-emergency-500 mb-2" />
            <span className="text-xs font-semibold text-navy-900 text-center">
              {selectedFile ? selectedFile.name : 'Click to select JPG, PNG, or MP4'}
            </span>
            <span className="text-[11px] text-slate-500 mt-1">Max 200 MB • EXIF GPS auto-parsed if present</span>
            <input type="file" accept=".jpg,.jpeg,.png,.mp4" onChange={handleFilePick} className="hidden" />
          </label>

          <div className="border-t border-slate-200 pt-3">
            <p className="text-xs font-bold text-navy-900 mb-2">UAV GNSS & Camera Intrinsics</p>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="text-[11px] text-slate-500">Sensor Latitude</label>
                <input type="number" step="any" value={sensorLat} onChange={(e) => setSensorLat(e.target.value)} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 mt-0.5" />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Sensor Longitude</label>
                <input type="number" step="any" value={sensorLon} onChange={(e) => setSensorLon(e.target.value)} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 mt-0.5" />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Altitude AGL (m)</label>
                <input type="number" step="any" value={sensorAlt} onChange={(e) => setSensorAlt(e.target.value)} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 mt-0.5" />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Focal Length (mm)</label>
                <input type="number" step="any" value={focalMm} onChange={(e) => setFocalMm(e.target.value)} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 mt-0.5" />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Yaw Heading (°)</label>
                <input type="number" step="any" value={yawDeg} onChange={(e) => setYawDeg(e.target.value)} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 mt-0.5" />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Gimbal Pitch (°)</label>
                <input type="number" step="any" value={pitchDeg} onChange={(e) => setPitchDeg(e.target.value)} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 mt-0.5" />
              </div>
            </div>
          </div>

          <label className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs cursor-pointer">
            <span className="flex items-center gap-2 font-medium text-slate-700">
              {piiRedacted ? <EyeOff className="w-4 h-4 text-emerald-600" /> : <Eye className="w-4 h-4 text-slate-400" />}
              Privacy Blur (Faces & Plates)
            </span>
            <input type="checkbox" checked={piiRedacted} onChange={(e) => setPiiRedacted(e.target.checked)} className="accent-emergency-500" />
          </label>

          {analyzing && (
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-semibold text-navy-900">
                <span>Running AI Detection & Georeferencing...</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                <div className="bg-emergency-500 h-2 transition-all duration-300" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={analyzing || !selectedFile}
            className="w-full py-2.5 rounded-lg bg-emergency-500 hover:bg-emergency-600 disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider transition-colors"
          >
            {analyzing ? 'Analyzing Media...' : 'Run AI Detection Pipeline'}
          </button>
        </form>

        {/* Media Viewer & Annotations */}
        <div className="lg:col-span-2 space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
                {isVideo ? <FileVideo className="w-4 h-4 text-emergency-500" /> : <ImageIcon className="w-4 h-4 text-emergency-500" />}
                Media & Annotated Visualization
              </h3>
              {result && (
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-orange-100 text-emergency-600">
                  {result.is_demo_mode ? 'DEMO MODE OUTPUT' : 'LIVE YOLO OUTPUT'} • {result.media.processing_time_ms} ms
                </span>
              )}
            </div>

            {!previewUrl ? (
              <div className="h-72 rounded-xl bg-slate-100 border border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-500 text-xs">
                <ImageIcon className="w-10 h-10 mb-2 text-slate-400" />
                Upload a satellite image, UAV image, or MP4 video to preview original & annotated detections.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 uppercase mb-1.5">Original Uploaded Media</p>
                  {isVideo ? (
                    <video src={previewUrl} controls className="w-full h-64 object-contain bg-black rounded-lg" />
                  ) : (
                    <img src={previewUrl} alt="Uploaded disaster scene" className="w-full h-64 object-contain bg-slate-900 rounded-lg" />
                  )}
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 uppercase mb-1.5">AI Annotated Output</p>
                  {result?.media.annotated_url ? (
                    isVideo ? (
                      <video src={result.media.annotated_url} controls className="w-full h-64 object-contain bg-black rounded-lg border-2 border-emergency-500" />
                    ) : (
                      <img src={result.media.annotated_url} alt="Annotated AI detections" className="w-full h-64 object-contain bg-slate-900 rounded-lg border-2 border-emergency-500" />
                    )
                  ) : (
                    <div className="w-full h-64 bg-slate-100 rounded-lg border border-slate-200 flex items-center justify-center text-xs text-slate-500 px-4 text-center">
                      Click "Run AI Detection Pipeline" to generate annotated bounding boxes and georeferenced records.
                    </div>
                  )}
                </div>
              </div>
            )}

            {result && (
              <div className="mt-4 bg-slate-50 border border-slate-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-navy-900 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  {result.inference_notice}
                </div>
                <div className="text-slate-600">
                  Total Detections: <b>{result.detections.length}</b> • GSD: <b>{result.media.gsd_cm_per_px ?? 'N/A'} cm/px</b>
                </div>
              </div>
            )}
          </div>

          {result && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm overflow-x-auto">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h4 className="text-sm font-bold text-navy-900">Detected Objects & Bounding Boxes</h4>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(result.class_counts).map(([cls, cnt]) => (
                    <span key={cls} className="px-2 py-0.5 rounded bg-navy-900 text-white text-[11px] font-semibold">
                      {cls.replace(/_/g, ' ')}: {cnt}
                    </span>
                  ))}
                </div>
              </div>
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-2 pr-3">Object ID</th>
                    <th className="py-2 pr-3">Class</th>
                    <th className="py-2 pr-3">Confidence</th>
                    <th className="py-2 pr-3">Bounding Box [x1,y1,x2,y2]</th>
                    <th className="py-2 pr-3">Estimated Coords</th>
                    <th className="py-2">Risk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.detections.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2 pr-3 font-mono font-semibold">{d.object_code}</td>
                      <td className="py-2 pr-3 font-medium">{d.object_class.replace(/_/g, ' ')}</td>
                      <td className="py-2 pr-3 font-semibold">{Math.round(d.confidence * 100)}%</td>
                      <td className="py-2 pr-3 font-mono text-[11px]">[{d.bbox.join(', ')}]</td>
                      <td className="py-2 pr-3 font-mono text-[11px]">
                        {d.latitude != null && d.longitude != null
                          ? `${d.latitude.toFixed(5)}, ${d.longitude.toFixed(5)}`
                          : 'UNAVAILABLE'}
                      </td>
                      <td className="py-2"><SeverityBadge level={d.risk_level} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
