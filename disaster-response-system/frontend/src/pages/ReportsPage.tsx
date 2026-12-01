import React from 'react';
import { Download, FileBarChart2, FileText } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiClient } from '../api/client';
import {
  AgentPlanResponse,
  DamageAssessment,
  DetectionRecord,
  MediaAsset,
  Mission,
} from '../types';
import { SeverityBadge } from '../components/common/Badge';

interface ReportsPageProps {
  mission: Mission;
  detections: DetectionRecord[];
  damage: DamageAssessment | null;
  agentPlan: AgentPlanResponse;
  mediaAssets: MediaAsset[];
  backendConnected: boolean;
}

export const ReportsPage: React.FC<ReportsPageProps> = ({
  mission,
  detections,
  damage,
  agentPlan,
  mediaAssets,
  backendConnected,
}) => {
  const classCounts = detections.reduce<Record<string, number>>((acc, d) => {
    acc[d.object_class] = (acc[d.object_class] || 0) + 1;
    return acc;
  }, {});
  const chartData = Object.entries(classCounts).map(([name, count]) => ({
    name: name.replace(/_/g, ' '),
    count,
  }));

  const handleDownloadCSV = () => {
    if (backendConnected) {
      window.open(apiClient.getDownloadUrl(`/missions/${mission.id}/export/csv`), '_blank');
      return;
    }
    const header = 'Object ID,Class,Latitude,Longitude,Confidence,Risk,Location Source,Timestamp\n';
    const body = detections
      .map(
        (d) =>
          `${d.object_code},${d.object_class},${d.latitude ?? 'N/A'},${d.longitude ?? 'N/A'},${d.confidence},${d.risk_level},${d.location_source},${d.detected_at}`
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${mission.mission_code}_report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPDF = () => {
    if (backendConnected) {
      window.open(apiClient.getDownloadUrl(`/missions/${mission.id}/report.pdf`), '_blank');
      return;
    }
    window.print();
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emergency-600">
            <FileBarChart2 className="w-4 h-4" />
            Disaster Assessment Report — {mission.mission_code}
          </div>
          <h3 className="text-lg font-bold text-navy-900 mt-1">{mission.title}</h3>
          <p className="text-xs text-slate-500">
            {mission.location_name} • Category: {mission.disaster_type} • Affected Area: {mission.affected_area_sq_km} sq km
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleDownloadPDF}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold"
          >
            <FileText className="w-4 h-4 text-emergency-400" />
            {backendConnected ? 'Download PDF Report' : 'Print / Save PDF'}
          </button>
          <button
            onClick={handleDownloadCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emergency-500 hover:bg-emergency-600 text-white text-xs font-semibold"
          >
            <Download className="w-4 h-4" />
            Download CSV
          </button>
        </div>
      </div>

      {/* Summary & Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
          <h4 className="text-sm font-bold text-navy-900">Impact & Building Damage Summary</h4>
          <p className="text-xs text-slate-600 leading-relaxed">
            {damage?.impact_summary || 'No damage summary computed yet.'}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
              <p className="text-slate-500">Total Detections</p>
              <p className="text-lg font-bold text-navy-900">{detections.length}</p>
            </div>
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
              <p className="text-slate-500">Affected Buildings</p>
              <p className="text-lg font-bold text-navy-900">{damage?.flood_affected_buildings ?? 0}</p>
            </div>
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
              <p className="text-slate-500">Blocked Roads</p>
              <p className="text-lg font-bold text-red-600">{damage?.blocked_roads_count ?? 0}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <h4 className="text-sm font-bold text-navy-900 mb-2">Detected Object Breakdown</h4>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#0F213E" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Annotated Media Snapshots */}
      {mediaAssets.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <h4 className="text-sm font-bold text-navy-900 mb-3">Annotated Media Assets ({mediaAssets.length})</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {mediaAssets.map((a) => (
              <div key={a.id} className="border border-slate-200 rounded-lg p-3">
                <p className="text-xs font-semibold text-navy-900 mb-2">{a.filename} ({a.inference_mode})</p>
                {a.annotated_url && (
                  a.media_type === 'uav_video' ? (
                    <video src={a.annotated_url} controls className="w-full h-48 object-contain bg-black rounded" />
                  ) : (
                    <img src={a.annotated_url} alt={a.filename} className="w-full h-48 object-contain bg-slate-900 rounded" />
                  )
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recommendations Snapshot */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
        <h4 className="text-sm font-bold text-navy-900 mb-3">Response Plan Summary</h4>
        <div className="space-y-2.5">
          {agentPlan.recommendations.map((r) => (
            <div key={r.id} className="border border-slate-200 rounded-lg p-3 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-navy-900">{r.id}: {r.title}</p>
                <p className="text-xs text-slate-600 mt-0.5">{r.action}</p>
              </div>
              <SeverityBadge level={r.priority} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
