import React from 'react';
import { Loader2 } from 'lucide-react';

export const LoadingSpinner: React.FC<{ label?: string }> = ({ label = 'Processing...' }) => (
  <div className="flex flex-col items-center justify-center py-12 text-slate-600 gap-3">
    <Loader2 className="w-8 h-8 animate-spin text-emergency-500" />
    <p className="text-sm font-medium">{label}</p>
  </div>
);
