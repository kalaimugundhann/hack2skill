import React from 'react';
import { Activity, Building2, Car, RouteOff, Users } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DamageAssessment, Mission } from '../types';
import { SeverityBadge, StatusBadge } from '../components/common/Badge';
import { StatCard } from '../components/common/StatCard';

interface DamageAssessmentPageProps {
  mission: Mission;
  damage: DamageAssessment | null;
}

export const DamageAssessmentPage: React.FC<DamageAssessmentPageProps> = ({ mission, damage }) => {
  if (!damage) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-600">
        No damage assessment generated yet for {mission.mission_code}. Upload imagery in Satellite & UAV AI to trigger automated damage assessment.
      </div>
    );
  }

  const impactChartData = [
    { metric: 'Buildings', count: damage.flood_affected_buildings },
    { metric: 'People', count: damage.people_in_affected_zones },
    { metric: 'Vehicles', count: damage.flood_affected_vehicles },
    { metric: 'Infra Damaged', count: damage.damaged_infrastructure_count },
    { metric: 'Blocked Roads', count: damage.blocked_roads_count },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-navy-900 text-white rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emergency-400">
            <Activity className="w-4 h-4" />
            AI Disaster Damage Assessment — {mission.mission_code}
          </div>
          <h3 className="text-lg font-bold mt-1">{mission.title}</h3>
          <p className="text-xs text-slate-300 mt-1 max-w-3xl">{damage.impact_summary}</p>
        </div>
        <div className="text-right">
          <p className="text-[11px] uppercase text-slate-400 mb-1">Overall Classification</p>
          <SeverityBadge level={damage.overall_severity} />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Flood-Affected Buildings" value={damage.flood_affected_buildings} sublabel="Structural impact" icon={Building2} accent="orange" />
        <StatCard label="Blocked Roads" value={damage.blocked_roads_count} sublabel="Inundation / debris" icon={RouteOff} accent="red" />
        <StatCard label="People in Affected Zones" value={damage.people_in_affected_zones} sublabel="Priority rescue" icon={Users} accent="red" />
        <StatCard label="Flood-Affected Vehicles" value={damage.flood_affected_vehicles} sublabel="Stranded assets" icon={Car} accent="navy" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <h4 className="text-sm font-bold text-navy-900 mb-3">Impact Count by Category</h4>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={impactChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="metric" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#F97316" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <h4 className="text-sm font-bold text-navy-900 mb-3">Road Network Accessibility</h4>
          <div className="space-y-3">
            {damage.road_network_status.map((rd) => (
              <div key={rd.road_id} className="border border-slate-200 rounded-lg p-3 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-navy-900">{rd.road_name}</p>
                  <p className="text-xs text-slate-600 mt-0.5">{rd.notes}</p>
                </div>
                <StatusBadge status={rd.status} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm overflow-x-auto">
        <h4 className="text-sm font-bold text-navy-900 mb-3">Zone-by-Zone Severity Breakdown</h4>
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500 uppercase">
              <th className="py-2 pr-3">Zone</th>
              <th className="py-2 pr-3">Severity</th>
              <th className="py-2 pr-3">Area (km²)</th>
              <th className="py-2 pr-3">Est. Depth</th>
              <th className="py-2 pr-3">Buildings</th>
              <th className="py-2 pr-3">People</th>
              <th className="py-2 pr-3">Vehicles</th>
              <th className="py-2">Blocked Roads</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {damage.zone_breakdown.map((z) => (
              <tr key={z.zone_id}>
                <td className="py-2.5 pr-3 font-semibold text-navy-900">{z.zone_name}</td>
                <td className="py-2.5 pr-3"><SeverityBadge level={z.severity} /></td>
                <td className="py-2.5 pr-3">{z.area_sq_km}</td>
                <td className="py-2.5 pr-3">{z.flood_depth_est_m != null ? `${z.flood_depth_est_m} m` : 'N/A'}</td>
                <td className="py-2.5 pr-3">{z.affected_buildings}</td>
                <td className="py-2.5 pr-3">{z.affected_people}</td>
                <td className="py-2.5 pr-3">{z.affected_vehicles}</td>
                <td className="py-2.5">{z.blocked_roads}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
