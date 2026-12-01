import React from 'react';
import {
  Activity,
  Bot,
  Compass,
  FileBarChart2,
  FolderKanban,
  Gauge,
  Globe2,
  LayoutDashboard,
  Satellite,
  ShieldCheck,
  Siren,
  X,
} from 'lucide-react';
import { NavTab } from '../../types';

interface SidebarProps {
  activeTab: NavTab;
  onSelect: (tab: NavTab) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.FC<{ className?: string }>; badge?: string }[] = [
  { id: 'dashboard', label: 'Command Dashboard', icon: LayoutDashboard },
  { id: 'missions', label: 'Mission Management', icon: FolderKanban },
  { id: 'media', label: 'Satellite & UAV AI', icon: Satellite },
  { id: 'georeferencing', label: 'Georeferencing', icon: Compass },
  { id: 'damage', label: 'Damage Assessment', icon: Activity },
  { id: 'gis', label: 'Interactive GIS Map', icon: Globe2 },
  { id: 'agents', label: 'Agentic AI Planner', icon: Bot, badge: '5 Agents' },
  { id: 'reports', label: 'Analytics & Reports', icon: FileBarChart2 },
  { id: 'evaluation', label: 'Accuracy & Eval', icon: Gauge },
  { id: 'admin', label: 'Admin & Privacy', icon: ShieldCheck },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelect,
  mobileOpen,
  onCloseMobile,
}) => {
  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-navy-950/60 z-30 lg:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-navy-900 text-white flex flex-col border-r border-navy-800 transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="px-4 py-4 border-b border-navy-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-emergency-500 to-orange-600 flex items-center justify-center shadow-lg">
              <Siren className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-wide leading-none">
                DRISHTI-AI
              </h1>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider mt-1">
                ISRO • NDMA Command
              </p>
            </div>
          </div>
          <button
            onClick={onCloseMobile}
            className="lg:hidden text-slate-400 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelect(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-emergency-500 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-navy-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                      active ? 'bg-white/20 text-white' : 'bg-navy-800 text-emergency-400'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-navy-800 bg-navy-950/60 text-[11px] text-slate-400">
          <p className="font-semibold text-slate-200">Spatial Reference: WGS84</p>
          <p className="mt-0.5">Target Georef Error: ≤ 10.0 m</p>
        </div>
      </aside>
    </>
  );
};
