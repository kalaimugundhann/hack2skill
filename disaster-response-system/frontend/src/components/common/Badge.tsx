import React from 'react';
import { SeverityLevel } from '../../types';

const SEVERITY_CLASSES: Record<SeverityLevel, string> = {
  Low: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Medium: 'bg-amber-100 text-amber-800 border-amber-200',
  High: 'bg-orange-100 text-orange-800 border-orange-300',
  Critical: 'bg-red-100 text-red-800 border-red-300',
};

export const SeverityBadge: React.FC<{ level: SeverityLevel }> = ({ level }) => (
  <span
    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
      SEVERITY_CLASSES[level] || SEVERITY_CLASSES.Medium
    }`}
  >
    {level === 'Critical' && (
      <span className="w-1.5 h-1.5 rounded-full bg-red-600 mr-1.5 animate-pulse" />
    )}
    {level}
  </span>
);

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const s = status.toLowerCase();
  const cls =
    s === 'completed' || s === 'available' || s === 'accessible'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : s === 'processing' || s === 'analyzed'
      ? 'bg-sky-50 text-sky-700 border-sky-200'
      : s === 'failed' || s === 'blocked_by_flood' || s === 'structurally_damaged'
      ? 'bg-red-50 text-red-700 border-red-200'
      : 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${cls}`}>
      {status.replace(/_/g, ' ').toUpperCase()}
    </span>
  );
};
