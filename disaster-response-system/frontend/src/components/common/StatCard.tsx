import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: LucideIcon;
  accent?: 'navy' | 'orange' | 'red' | 'emerald' | 'sky';
}

const ACCENT_MAP: Record<NonNullable<StatCardProps['accent']>, string> = {
  navy: 'bg-navy-800 text-white',
  orange: 'bg-emergency-500 text-white',
  red: 'bg-red-600 text-white',
  emerald: 'bg-emerald-600 text-white',
  sky: 'bg-sky-600 text-white',
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  sublabel,
  icon: Icon,
  accent = 'navy',
}) => {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition-all duration-200 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 truncate">
          {label}
        </p>
        <p className="mt-1.5 text-2xl font-extrabold text-navy-900 tabular-nums">
          {value}
        </p>
        {sublabel && (
          <p className="mt-1 text-xs text-slate-500 truncate">{sublabel}</p>
        )}
      </div>
      <div className={`p-2.5 rounded-lg shrink-0 shadow-sm ${ACCENT_MAP[accent]}`}>
        <Icon className="w-5 h-5" />
      </div>
    </div>
  );
};
