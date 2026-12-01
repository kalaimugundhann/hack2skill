import React, { useMemo, useState } from 'react';
import { Filter, Layers } from 'lucide-react';
import {
  DamageAssessment,
  DetectionRecord,
  EmergencyResource,
  Mission,
} from '../types';
import { DisasterMap } from '../components/Map/DisasterMap';

interface InteractiveGISPageProps {
  mission: Mission;
  missions: Mission[];
  detections: DetectionRecord[];
  resources: EmergencyResource[];
  damage: DamageAssessment | null;
  onSelectMission: (id: string) => void;
}

export const InteractiveGISPage: React.FC<InteractiveGISPageProps> = ({
  mission,
  missions,
  detections,
  resources,
  damage,
  onSelectMission,
}) => {
  const [classFilter, setClassFilter] = useState<string>('All');
  const [riskFilter, setRiskFilter] = useState<string>('All');
  const [showFloodZones, setShowFloodZones] = useState(true);
  const [showResources, setShowResources] = useState(true);
  const [showRoads, setShowRoads] = useState(true);

  const filteredDetections = useMemo(() => {
    return detections.filter((d) => {
      if (classFilter !== 'All' && d.object_class !== classFilter) return false;
      if (riskFilter !== 'All' && d.risk_level !== riskFilter) return false;
      return true;
    });
  }, [detections, classFilter, riskFilter]);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-navy-900">
            <Filter className="w-4 h-4 text-emergency-500" />
            Filters:
          </div>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5"
          >
            <option value="All">All Object Classes</option>
            <option value="person">People</option>
            <option value="vehicle">Vehicles</option>
            <option value="building">Buildings</option>
            <option value="flooded_region">Flooded Regions</option>
            <option value="damaged_infrastructure">Damaged Infrastructure</option>
          </select>
          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
            className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5"
          >
            <option value="All">All Risk Levels</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1 font-bold text-navy-900">
            <Layers className="w-4 h-4 text-emergency-500" />
            Layers:
          </span>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={showFloodZones} onChange={(e) => setShowFloodZones(e.target.checked)} className="accent-emergency-500" />
            Flood Zones
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={showRoads} onChange={(e) => setShowRoads(e.target.checked)} className="accent-emergency-500" />
            Road Network
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={showResources} onChange={(e) => setShowResources(e.target.checked)} className="accent-emergency-500" />
            Hospitals & Shelters
          </label>
        </div>
      </div>

      <DisasterMap
        centerLat={mission.center_lat}
        centerLon={mission.center_lon}
        zoom={14}
        heightClass="h-[calc(100vh-250px)] min-h-[480px]"
        missions={missions}
        detections={filteredDetections}
        resources={resources}
        roads={damage?.road_network_status || []}
        showFloodZones={showFloodZones}
        showResources={showResources}
        showRoads={showRoads}
        onSelectMission={onSelectMission}
      />

      {/* Legend */}
      <div className="bg-white rounded-xl border border-slate-200 px-4 py-2.5 flex flex-wrap items-center gap-4 text-[11px] text-slate-700">
        <span className="font-bold text-navy-900">Legend:</span>
        <span><b className="text-red-600">[P]</b> Person</span>
        <span><b className="text-amber-600">[V]</b> Vehicle</span>
        <span><b className="text-blue-600">[B]</b> Building</span>
        <span><b className="text-sky-600">[F]</b> Flooded Region</span>
        <span><b className="text-orange-600">[D]</b> Damaged Infra</span>
        <span><b className="text-emerald-700">[H+]</b> Hospital</span>
        <span><b className="text-teal-700">[SH]</b> Shelter</span>
        <span><b className="text-orange-500">[NR]</b> NDRF Rescue</span>
      </div>
    </div>
  );
};
