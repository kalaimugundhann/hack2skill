import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'warning' | 'error' | 'info';
  title: string;
  message: string;
}

export const ToastStack: React.FC<{
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (!toasts.length) return null;
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((t) => {
        const icon =
          t.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
          ) : t.type === 'warning' || t.type === 'error' ? (
            <AlertTriangle className="w-5 h-5 text-emergency-500 shrink-0" />
          ) : (
            <Info className="w-5 h-5 text-sky-500 shrink-0" />
          );
        return (
          <div
            key={t.id}
            className="pointer-events-auto bg-navy-900 text-white border border-navy-700 rounded-xl shadow-xl p-3.5 flex items-start gap-3"
          >
            {icon}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-emergency-400">
                {t.title}
              </p>
              <p className="text-xs text-slate-200 mt-0.5">{t.message}</p>
            </div>
            <button
              onClick={() => onDismiss(t.id)}
              className="text-slate-400 hover:text-white"
              aria-label="Close notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
