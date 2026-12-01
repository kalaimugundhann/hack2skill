import React from 'react';
import {
  AlertTriangle,
  Building2,
  Car,
  Compass,
  FolderKanban,
  MapPin,
  ShieldAlert,
  Truck,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  DamageAssessment,
  DashboardSummary,
  DetectionRecord,
  EmergencyResource,
  Mission,
  NavTab,
} from '../types';
import { StatCard } from '../components/common/StatCard';
import { SeverityBadge, StatusBadge } from '../components/common/Badge';
import { DisasterMap } from '../components/Map/DisasterMap';

interface DashboardPageProps {
  summary: DashboardSummary;
  missions: Mission[];
  activeMission: Mission;
  detections: DetectionRecord[];
  resources: EmergencyResource[];
  damage: DamageAssessment | null;
  onSelectMission: (id: string) => void;
  onNavigate: (tab: NavTab) => void;
}

const RISK_COLORS: Record<string, string> = {
  Low: '#10B981',
  Medium: '#F59E0B',
  High: '#F97316',
  Critical: '#DC2626',
};

export const DashboardPage: React.FC<DashboardPageProps> = ({
  summary,
  missions,
  activeMission,
  detections,
  resources,
  damage,
  onSelectMission,
  onNavigate,
}) => {
  return (
    <div className="space-y-6">
      {/* KPI Grid (All 7 requested metrics) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3.5">
        <StatCard label="Disaster Missions" value={summary.total_missions} sublabel="Active & archived" icon={FolderKanban} accent="navy" />
        <StatCard label="Affected Areas" value={`${summary.affected_area_sq_km} km²`} sublabel="Estimated footprint" icon={MapPin} accent="sky" />
        <StatCard label="Detected People" value={summary.detected_people} sublabel="UAV/Sat detections" icon={Users} accent="red" />
        <StatCard label="Detected Vehicles" value={summary.detected_vehicles} sublabel="In impact zones" icon={Car} accent="orange" />
        <StatCard label="Damaged Buildings" value={summary.damaged_buildings} sublabel="Assessed structures" icon={Building2} accent="orange" />
        <StatCard label="High-Risk Zones" value={summary.high_risk_zones} sublabel="High & Critical" icon={AlertTriangle} accent="red" />
        <StatCard label="Emergency Resources" value={summary.available_emergency_resources} sublabel="Available units" icon={Truck} accent="emerald" />
      </div>

      {/* Charts & Interactive Map */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
                <Compass className="w-4 h-4 text-emergency-500" />
                Live Situation Map — {activeMission.mission_code}
              </h3>
              <p className="text-xs text-slate-500">{activeMission.location_name}</p>
            </div>
            <button
              onClick={() => onNavigate('gis')}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-navy-900 text-white hover:bg-navy-800"
            >
              Open Full-Screen GIS
            </button>
          </div>
          <DisasterMap
            centerLat={activeMission.center_lat}
            centerLon={activeMission.center_lon}
            missions={missions}
            detections={detections}
            resources={resources}
            roads={damage?.road_network_status || []}
            heightClass="h-[360px]"
            onSelectMission={onSelectMission}
          />
        </div>

        <div className="space-y-6">
          {/* Risk Level Distribution */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <h3 className="text-sm font-bold text-navy-900 mb-2">Risk-Level Distribution</h3>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={summary.risk_distribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={38}
                    outerRadius={66}
                    paddingAngle={3}
                  >
                    {summary.risk_distribution.map((entry) => (
                      <Cell key={entry.name} fill={RISK_COLORS[entry.name] || '#64748B'} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap justify-center gap-3 text-xs">
              {summary.risk_distribution.map((r) => (
                <span key={r.name} className="inline-flex items-center gap-1.5 text-slate-700">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ background: RISK_COLORS[r.name] || '#64748B' }}
                  />
                  {r.name}: <b>{r.value}</b>
                </span>
              ))}
            </div>
          </div>

          {/* Detection Statistics */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <h3 className="text-sm font-bold text-navy-900 mb-2">Detection Statistics</h3>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.detection_breakdown} margin={{ top: 5, right: 10, left: -18, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="category" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0F213E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Missions & Activity Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-4 shadow-sm overflow-x-auto">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-navy-900">Recent Disaster Missions</h3>
            <button
              onClick={() => onNavigate('missions')}
              className="text-xs font-semibold text-emergency-600 hover:underline"
            >
              Manage All Missions →
            </button>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase">
                <th className="py-2 pr-3">Code</th>
                <th className="py-2 pr-3">Mission</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Severity</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Progress</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {missions.slice(0, 6).map((m) => (
                <tr
                  key={m.id}
                  onClick={() => onSelectMission(m.id)}
                  className={`cursor-pointer hover:bg-slate-50 ${
                    m.id === activeMission.id ? 'bg-orange-50/40' : ''
                  }`}
                >
                  <td className="py-2.5 pr-3 font-mono font-semibold text-navy-900">{m.mission_code}</td>
                  <td className="py-2.5 pr-3">
                    <div className="font-semibold text-slate-900">{m.title}</div>
                    <div className="text-[11px] text-slate-500">{m.location_name}</div>
                  </td>
                  <td className="py-2.5 pr-3 font-medium">{m.disaster_type}</td>
                  <td className="py-2.5 pr-3"><SeverityBadge level={m.severity} /></td>
                  <td className="py-2.5 pr-3"><StatusBadge status={m.status} /></td>
                  <td className="py-2.5 w-28">
                    <div className="w-full bg-slate-200 rounded-full h-1.5">
                      <div
                        className="bg-emergency-500 h-1.5 rounded-full"
                        style={{ width: `${m.progress_pct}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-slate-500">{m.progress_pct}%</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-navy-900 text-white rounded-xl p-4 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-emergency-400 text-xs font-bold uppercase tracking-wider">
              <ShieldAlert className="w-4 h-4" />
              Disaster Activity Overview
            </div>
            <h3 className="text-base font-bold mt-2">{activeMission.title}</h3>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              {damage?.impact_summary || activeMission.description || 'Select a mission or upload UAV/satellite imagery to initiate AI analysis.'}
            </p>
            <div className="mt-4 space-y-2 text-xs">
              {summary.mission_status_counts.map((s) => (
                <div key={s.status} className="flex items-center justify-between bg-navy-800 px-3 py-2 rounded-lg">
                  <span className="text-slate-300">{s.status} Missions</span>
                  <span className="font-bold text-white">{s.count}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              onClick={() => onNavigate('media')}
              className="px-3 py-2 rounded-lg bg-emergency-500 hover:bg-emergency-600 text-white text-xs font-semibold text-center"
            >
              Upload Media
            </button>
            <button
              onClick={() => onNavigate('agents')}
              className="px-3 py-2 rounded-lg bg-navy-700 hover:bg-navy-600 text-white text-xs font-semibold text-center"
            >
              Run 5-Agent AI
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
