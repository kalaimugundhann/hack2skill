import React, { useState } from 'react';
import { Lock, X } from 'lucide-react';
import { apiClient } from '../api/client';
import { User } from '../types';

interface LoginModalProps {
  open: boolean;
  backendConnected: boolean;
  onClose: () => void;
  onSuccess: (user: User) => void;
  onNotify: (type: 'success' | 'warning' | 'error' | 'info', title: string, message: string) => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  open,
  backendConnected,
  onClose,
  onSuccess,
  onNotify,
}) => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('Drishti@2026');
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    if (!backendConnected) {
      const roleMap: Record<string, User['role']> = {
        admin: 'admin',
        coordinator: 'coordinator',
        analyst: 'analyst',
        responder: 'responder',
        viewer: 'viewer',
      };
      onSuccess({
        id: 'offline-user',
        username,
        full_name: `${username.toUpperCase()} (Offline Demo)`,
        email: `${username}@drishti.ndma.gov.in`,
        role: roleMap[username] || 'analyst',
        organization: 'NDMA Demo Session',
        is_active: true,
        created_at: new Date().toISOString(),
      });
      setLoading(false);
      onClose();
      return;
    }

    try {
      const res = await apiClient.login(username, password);
      apiClient.setToken(res.access_token);
      onSuccess(res.user);
      onNotify('success', 'Signed In', `Authenticated as ${res.user.full_name} (${res.user.role}).`);
      onClose();
    } catch (err) {
      onNotify('error', 'Login Failed', err instanceof Error ? err.message : 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-navy-900 font-bold text-base">
            <Lock className="w-4 h-4 text-emergency-500" />
            Command Center Sign In (RBAC)
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Username</label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              required
            />
          </div>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              required
            />
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-[11px] text-slate-600">
            <p className="font-semibold text-navy-900 mb-1">Demo Accounts (Password: <code>Drishti@2026</code>):</p>
            <div className="flex flex-wrap gap-1.5">
              {['admin', 'coordinator', 'analyst', 'responder', 'viewer'].map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUsername(u)}
                  className="px-2 py-0.5 rounded bg-white border border-slate-300 hover:border-emergency-500 font-medium"
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white font-bold uppercase tracking-wider"
          >
            {loading ? 'Authenticating...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
};
