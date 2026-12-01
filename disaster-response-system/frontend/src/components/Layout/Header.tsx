import React from 'react';
import { Bell, LogIn, LogOut, Menu, Radio, Search, User as UserIcon } from 'lucide-react';
import { Mission, User } from '../../types';

interface HeaderProps {
  title: string;
  missions: Mission[];
  selectedMissionId: string;
  onSelectMission: (id: string) => void;
  backendConnected: boolean;
  isDemoAiMode: boolean;
  storageMode: string;
  user: User | null;
  onOpenLogin: () => void;
  onLogout: () => void;
  onToggleMobileMenu: () => void;
  searchQuery: string;
  onSearchChange: (val: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  missions,
  selectedMissionId,
  onSelectMission,
  backendConnected,
  isDemoAiMode,
  storageMode,
  user,
  onOpenLogin,
  onLogout,
  onToggleMobileMenu,
  searchQuery,
  onSearchChange,
}) => {
  return (
    <header className="bg-white border-b border-slate-200 px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-20">
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleMobileMenu}
          className="lg:hidden p-2 rounded-lg border border-slate-200 text-navy-900 hover:bg-slate-100"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div>
          <h2 className="text-base sm:text-lg font-bold text-navy-900 leading-tight">{title}</h2>
          <div className="flex flex-wrap items-center gap-2 mt-0.5">
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                backendConnected
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border border-amber-200'
              }`}
            >
              <Radio className="w-3 h-3" />
              {backendConnected ? `API Online (${storageMode})` : 'Offline Browser Demo Mode'}
            </span>
            <span className="inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full bg-orange-50 text-emergency-600 border border-orange-200">
              {isDemoAiMode ? 'Demo CV / Sample AI Mode' : 'Live YOLO Weights'}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative hidden md:block">
          <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search missions or zones..."
            className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emergency-500 w-48"
          />
        </div>

        <select
          value={selectedMissionId}
          onChange={(e) => onSelectMission(e.target.value)}
          className="text-xs font-medium border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white text-navy-900 focus:outline-none focus:ring-2 focus:ring-emergency-500 max-w-[230px]"
          aria-label="Active disaster mission"
        >
          {missions.map((m) => (
            <option key={m.id} value={m.id}>
              {m.mission_code} — {m.disaster_type} ({m.severity})
            </option>
          ))}
        </select>

        {user ? (
          <div className="flex items-center gap-2 bg-navy-900 text-white px-3 py-1.5 rounded-lg text-xs">
            <UserIcon className="w-3.5 h-3.5 text-emergency-400" />
            <span className="font-semibold hidden sm:inline">{user.username}</span>
            <span className="px-1.5 py-0.5 rounded bg-navy-700 text-[10px] uppercase">
              {user.role}
            </span>
            <button
              onClick={onLogout}
              className="ml-1 text-slate-300 hover:text-white"
              title="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            onClick={onOpenLogin}
            className="inline-flex items-center gap-1.5 bg-navy-900 hover:bg-navy-800 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors"
          >
            <LogIn className="w-3.5 h-3.5 text-emergency-400" />
            Sign In (RBAC)
          </button>
        )}

        <span className="relative p-1.5 text-slate-500 hidden sm:inline-flex" title="Active Alerts">
          <Bell className="w-4 h-4" />
          <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emergency-500" />
        </span>
      </div>
    </header>
  );
};
