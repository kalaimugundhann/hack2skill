import React, { useState } from 'react';
import { FolderPlus, Search, Upload } from 'lucide-react';
import { apiClient } from '../api/client';
import { DisasterType, Mission, NavTab, SeverityLevel } from '../types';
import { SeverityBadge, StatusBadge } from '../components/common/Badge';

interface MissionsPageProps {
  missions: Mission[];
  activeMissionId: string;
  backendConnected: boolean;
  onSelectMission: (id: string) => void;
  onMissionCreated: (mission: Mission) => void;
  onNavigate: (tab: NavTab) => void;
  onNotify: (type: 'success' | 'warning' | 'error' | 'info', title: string, message: string) => void;
}

const DISASTER_TYPES: DisasterType[] = ['Flood', 'Earthquake', 'Landslide', 'Cyclone', 'Forest Fire'];

export const MissionsPage: React.FC<MissionsPageProps> = ({
  missions,
  activeMissionId,
  backendConnected,
  onSelectMission,
  onMissionCreated,
  onNavigate,
  onNotify,
}) => {
  const [title, setTitle] = useState('');
  const [disasterType, setDisasterType] = useState<DisasterType>('Flood');
  const [locationName, setLocationName] = useState('');
  const [centerLat, setCenterLat] = useState('26.1850');
  const [centerLon, setCenterLon] = useState('91.7450');
  const [severity, setSeverity] = useState<SeverityLevel>('High');
  const [description, setDescription] = useState('');
  const [filterType, setFilterType] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !locationName.trim()) {
      onNotify('warning', 'Missing Fields', 'Please provide a mission title and location.');
      return;
    }
    setCreating(true);
    const lat = Number(centerLat);
    const lon = Number(centerLon);
    if (Number.isNaN(lat) || Number.isNaN(lon)) {
      onNotify('error', 'Invalid Coordinates', 'Latitude and Longitude must be valid decimal degrees.');
      setCreating(false);
      return;
    }

    if (!backendConnected) {
      const now = new Date().toISOString();
      const offlineMission: Mission = {
        id: `msn-local-${Date.now()}`,
        mission_code: `MSN-2026-${String(missions.length + 1).padStart(3, '0')}`,
        title: title.trim(),
        disaster_type: disasterType,
        location_name: locationName.trim(),
        center_lat: lat,
        center_lon: lon,
        affected_area_sq_km: 0,
        status: 'created',
        severity,
        progress_pct: 10,
        description: description.trim() || undefined,
        privacy_masked: false,
        created_at: now,
        updated_at: now,
        detection_count: 0,
        media_count: 0,
      };
      onMissionCreated(offlineMission);
      setTitle('');
      setLocationName('');
      setDescription('');
      setCreating(false);
      onNotify('info', 'Mission Created (Offline Demo)', `${offlineMission.mission_code} added locally. Connect backend to persist.`);
      return;
    }

    try {
      const created = await apiClient.createMission({
        title: title.trim(),
        disaster_type: disasterType,
        location_name: locationName.trim(),
        center_lat: lat,
        center_lon: lon,
        severity,
        description: description.trim() || undefined,
      });
      onMissionCreated(created);
      setTitle('');
      setLocationName('');
      setDescription('');
      onNotify('success', 'Mission Created', `${created.mission_code} initialized. You can now upload satellite or UAV media.`);
    } catch (err) {
      onNotify('error', 'Mission Creation Failed', err instanceof Error ? err.message : 'Server error');
    } finally {
      setCreating(false);
    }
  };

  const filteredMissions = missions.filter((m) => {
    if (filterType !== 'All' && m.disaster_type !== filterType) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        m.title.toLowerCase().includes(q) ||
        m.location_name.toLowerCase().includes(q) ||
        m.mission_code.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Create New Mission Form */}
      <form onSubmit={handleCreate} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3.5 h-fit">
        <div className="flex items-center gap-2 text-sm font-bold text-navy-900">
          <FolderPlus className="w-4 h-4 text-emergency-500" />
          Create Disaster Mission
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Mission Title</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Majuli Island Flood Recon"
            className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2"
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Disaster Category</label>
            <select
              value={disasterType}
              onChange={(e) => setDisasterType(e.target.value as DisasterType)}
              className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2"
            >
              {DISASTER_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Severity</label>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value as SeverityLevel)}
              className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2"
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Disaster Location</label>
          <input
            value={locationName}
            onChange={(e) => setLocationName(e.target.value)}
            placeholder="District, State / Sector"
            className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2"
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Center Latitude</label>
            <input
              type="number"
              step="any"
              value={centerLat}
              onChange={(e) => setCenterLat(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Center Longitude</label>
            <input
              type="number"
              step="any"
              value={centerLon}
              onChange={(e) => setCenterLon(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Operational Notes</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            placeholder="Describe UAV corridor, satellite pass, or priority area..."
            className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2"
          />
        </div>

        <button
          type="submit"
          disabled={creating}
          className="w-full py-2.5 rounded-lg bg-emergency-500 hover:bg-emergency-600 text-white text-xs font-bold uppercase tracking-wider"
        >
          {creating ? 'Creating Mission...' : 'Create Mission'}
        </button>
      </form>

      {/* Mission History & Progress Tracker */}
      <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-navy-900">Mission Registry & Progress ({filteredMissions.length})</h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter missions..."
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5"
            >
              <option value="All">All Types</option>
              {DISASTER_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-3">
          {filteredMissions.map((m) => {
            const isSelected = m.id === activeMissionId;
            return (
              <div
                key={m.id}
                onClick={() => onSelectMission(m.id)}
                className={`rounded-xl border p-4 cursor-pointer transition-all ${
                  isSelected
                    ? 'border-emergency-500 bg-orange-50/30 shadow-sm'
                    : 'border-slate-200 hover:border-navy-600'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-navy-900">{m.mission_code}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-semibold">
                        {m.disaster_type}
                      </span>
                      <SeverityBadge level={m.severity} />
                      <StatusBadge status={m.status} />
                    </div>
                    <h4 className="text-sm font-bold text-navy-900 mt-1">{m.title}</h4>
                    <p className="text-xs text-slate-500">
                      {m.location_name} • ({m.center_lat.toFixed(4)}, {m.center_lon.toFixed(4)})
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectMission(m.id);
                        onNavigate('media');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-navy-900 text-white text-[11px] font-semibold hover:bg-navy-800"
                    >
                      <Upload className="w-3 h-3" /> Upload Media
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectMission(m.id);
                        onNavigate('reports');
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-navy-900 text-[11px] font-semibold hover:bg-slate-100"
                    >
                      View Report
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-3 text-[11px] text-slate-600">
                  <div className="flex-1 bg-slate-200 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-emergency-500 h-1.5 rounded-full" style={{ width: `${m.progress_pct}%` }} />
                  </div>
                  <span className="font-semibold">{m.progress_pct}%</span>
                  <span>• {m.detection_count} detections</span>
                  <span>• {m.affected_area_sq_km} km²</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
