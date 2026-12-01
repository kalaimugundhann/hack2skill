import React, { useEffect, useState } from 'react';
import { Lock, ShieldCheck, Users } from 'lucide-react';
import { apiClient } from '../api/client';
import { PrivacySettings, User } from '../types';

interface AdminPageProps {
  currentUser: User | null;
  backendConnected: boolean;
  storageMode: string;
  aiMode: string;
  onNotify: (type: 'success' | 'warning' | 'error' | 'info', title: string, message: string) => void;
}

export const AdminPage: React.FC<AdminPageProps> = ({
  currentUser,
  backendConnected,
  storageMode,
  aiMode,
  onNotify,
}) => {
  const [privacy, setPrivacy] = useState<PrivacySettings>({
    enable_pii_redaction: true,
    public_coordinate_decimals: 2,
    mask_viewer_coordinates: true,
  });
  const [auditLogs, setAuditLogs] = useState<{ id: string; actor_username: string; action: string; resource_type: string; created_at: string }[]>([]);

  useEffect(() => {
    if (!backendConnected) return;
    apiClient.getPrivacySettings().then(setPrivacy).catch(() => {});
    apiClient.getAuditLogs().then(setAuditLogs).catch(() => {});
  }, [backendConnected]);

  const handleSavePrivacy = async () => {
    if (!backendConnected) {
      onNotify('info', 'Privacy Settings Updated (Local)', 'Connect backend to persist privacy settings server-side.');
      return;
    }
    try {
      const updated = await apiClient.updatePrivacySettings(privacy);
      setPrivacy(updated);
      onNotify('success', 'Privacy Policy Updated', 'Coordinate masking and PII redaction rules saved.');
    } catch (err) {
      onNotify('error', 'Update Failed', err instanceof Error ? err.message : 'Unable to save privacy policy');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Privacy & Sensitive Data Protection */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-navy-900">
            <Lock className="w-4 h-4 text-emergency-500" />
            Privacy Protection & Imagery Redaction
          </div>
          <p className="text-xs text-slate-600">
            Protects survivor identities and sensitive civilian coordinates in shared reports and viewer sessions.
          </p>

          <label className="flex items-center justify-between border border-slate-200 rounded-lg p-3 text-xs cursor-pointer">
            <span className="font-semibold text-navy-900">Auto-Blur Faces & License Plates on Upload</span>
            <input
              type="checkbox"
              checked={privacy.enable_pii_redaction}
              onChange={(e) => setPrivacy({ ...privacy, enable_pii_redaction: e.target.checked })}
              className="accent-emergency-500"
            />
          </label>

          <label className="flex items-center justify-between border border-slate-200 rounded-lg p-3 text-xs cursor-pointer">
            <span className="font-semibold text-navy-900">Coarsen Coordinates for Public / Viewer Role</span>
            <input
              type="checkbox"
              checked={privacy.mask_viewer_coordinates}
              onChange={(e) => setPrivacy({ ...privacy, mask_viewer_coordinates: e.target.checked })}
              className="accent-emergency-500"
            />
          </label>

          <div className="border border-slate-200 rounded-lg p-3 text-xs">
            <label className="font-semibold text-navy-900 block mb-1">
              Public Coordinate Decimal Precision ({privacy.public_coordinate_decimals} decimals ≈ {privacy.public_coordinate_decimals === 2 ? '1.1 km' : privacy.public_coordinate_decimals <= 3 ? '110 m' : '11 m'})
            </label>
            <input
              type="range"
              min={1}
              max={5}
              value={privacy.public_coordinate_decimals}
              onChange={(e) => setPrivacy({ ...privacy, public_coordinate_decimals: Number(e.target.value) })}
              className="w-full accent-emergency-500"
            />
          </div>

          <button
            onClick={handleSavePrivacy}
            className="px-4 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-bold uppercase"
          >
            Save Privacy Policy
          </button>
        </div>

        {/* System Health & RBAC Matrix */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-navy-900">
            <ShieldCheck className="w-4 h-4 text-emergency-500" />
            System Architecture & RBAC Status
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
              <p className="text-slate-500">Database Mode</p>
              <p className="font-bold text-navy-900 mt-0.5">{storageMode}</p>
            </div>
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
              <p className="text-slate-500">AI Detection Mode</p>
              <p className="font-bold text-emergency-600 mt-0.5">{aiMode}</p>
            </div>
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
              <p className="text-slate-500">Active Session User</p>
              <p className="font-bold text-navy-900 mt-0.5">{currentUser ? `${currentUser.username} (${currentUser.role})` : 'Guest / Unauthenticated'}</p>
            </div>
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
              <p className="text-slate-500">API Connection</p>
              <p className="font-bold text-navy-900 mt-0.5">{backendConnected ? 'Connected' : 'Offline Fallback'}</p>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-3">
            <p className="text-xs font-bold text-navy-900 flex items-center gap-1.5 mb-2">
              <Users className="w-3.5 h-3.5 text-emergency-500" /> Role-Based Access Accounts (Demo Password: <code>Drishti@2026</code>)
            </p>
            <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-700">
              <div className="bg-slate-50 p-2 rounded"><b>admin</b> — Full system & privacy control</div>
              <div className="bg-slate-50 p-2 rounded"><b>coordinator</b> — Mission & dispatch oversight</div>
              <div className="bg-slate-50 p-2 rounded"><b>analyst</b> — Satellite/UAV AI & georeferencing</div>
              <div className="bg-slate-50 p-2 rounded"><b>responder</b> — Field GIS & rescue routing</div>
            </div>
          </div>
        </div>
      </div>

      {/* Audit Log */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
        <h4 className="text-sm font-bold text-navy-900 mb-3">Recent Audit & Access Log</h4>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-slate-500">No backend audit entries recorded in this session yet.</p>
        ) : (
          <div className="space-y-1.5 text-xs">
            {auditLogs.slice(0, 12).map((log) => (
              <div key={log.id} className="flex items-center justify-between border-b border-slate-100 py-1.5">
                <span>
                  <b className="text-navy-900">{log.actor_username}</b> — <code>{log.action}</code> ({log.resource_type})
                </span>
                <span className="text-slate-500">{new Date(log.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
