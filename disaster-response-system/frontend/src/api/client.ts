import {
  AgentPlanResponse,
  DamageAssessment,
  DashboardSummary,
  DetectionRecord,
  EmergencyResource,
  EvaluationRun,
  MediaAnalysisResponse,
  MediaAsset,
  Mission,
  PrivacySettings,
  User,
} from '../types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

class ApiClient {
  private token: string | null = localStorage.getItem('drishti_token');

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem('drishti_token', token);
    } else {
      localStorage.removeItem('drishti_token');
    }
  }

  getToken(): string | null {
    return this.token;
  }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = {
      ...(options.headers as Record<string, string> | undefined),
    };
    if (!(options.body instanceof FormData) && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try {
        const body = await res.json();
        detail = body.detail || detail;
      } catch {
        // ignore parse errors
      }
      throw new Error(detail);
    }
    return (await res.json()) as T;
  }

  health() {
    return this.request<{ status: string; storage_mode: string; ai_mode: string; is_demo_ai_mode: boolean }>('/health');
  }

  login(username: string, password: string) {
    return this.request<{ access_token: string; token_type: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  }

  me() {
    return this.request<User>('/auth/me');
  }

  getDashboardSummary() {
    return this.request<DashboardSummary>('/dashboard/summary');
  }

  listMissions(params?: { disaster_type?: string; status?: string; search?: string }) {
    const qs = new URLSearchParams();
    if (params?.disaster_type && params.disaster_type !== 'All') qs.set('disaster_type', params.disaster_type);
    if (params?.status && params.status !== 'All') qs.set('status', params.status);
    if (params?.search) qs.set('search', params.search);
    const q = qs.toString();
    return this.request<Mission[]>(`/missions${q ? `?${q}` : ''}`);
  }

  createMission(payload: {
    title: string;
    disaster_type: string;
    location_name: string;
    center_lat: number;
    center_lon: number;
    description?: string;
    severity?: string;
    privacy_masked?: boolean;
  }) {
    return this.request<Mission>('/missions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  getMissionDamage(missionId: string) {
    return this.request<DamageAssessment>(`/missions/${missionId}/damage`);
  }

  listMedia(missionId?: string) {
    const q = missionId ? `?mission_id=${encodeURIComponent(missionId)}` : '';
    return this.request<MediaAsset[]>(`/media${q}`);
  }

  uploadMediaWithProgress(
    formData: FormData,
    onProgress: (pct: number) => void
  ): Promise<MediaAnalysisResponse> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE}/media/upload`);
      if (this.token) {
        xhr.setRequestHeader('Authorization', `Bearer ${this.token}`);
      }
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          onProgress(Math.min(80, Math.round((e.loaded / e.total) * 70)));
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress(100);
          try {
            resolve(JSON.parse(xhr.responseText));
          } catch {
            reject(new Error('Invalid JSON from media upload endpoint'));
          }
        } else {
          let detail = `Upload failed (${xhr.status})`;
          try {
            detail = JSON.parse(xhr.responseText).detail || detail;
          } catch {
            // ignore
          }
          reject(new Error(detail));
        }
      };
      xhr.onerror = () => reject(new Error('Network error reaching backend /api/media/upload'));
      xhr.send(formData);
    });
  }

  listDetections(params?: { mission_id?: string; object_class?: string; risk_level?: string }) {
    const qs = new URLSearchParams();
    if (params?.mission_id) qs.set('mission_id', params.mission_id);
    if (params?.object_class && params.object_class !== 'All') qs.set('object_class', params.object_class);
    if (params?.risk_level && params.risk_level !== 'All') qs.set('risk_level', params.risk_level);
    const q = qs.toString();
    return this.request<DetectionRecord[]>(`/gis/detections${q ? `?${q}` : ''}`);
  }

  listResources(nearLat?: number, nearLon?: number) {
    const qs = new URLSearchParams();
    if (nearLat !== undefined && nearLon !== undefined) {
      qs.set('near_lat', String(nearLat));
      qs.set('near_lon', String(nearLon));
    }
    const q = qs.toString();
    return this.request<EmergencyResource[]>(`/gis/resources${q ? `?${q}` : ''}`);
  }

  georeferencePreview(payload: Record<string, unknown>) {
    return this.request<{
      latitude: number | null;
      longitude: number | null;
      location_source: string;
      positional_uncertainty_m: number | null;
      gsd_cm_per_px: number;
    }>('/gis/georeference-preview', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  getAgentPlan(missionId: string) {
    return this.request<AgentPlanResponse>(`/agents/runs/${missionId}`);
  }

  runAgentPlan(missionId: string) {
    return this.request<AgentPlanResponse>(`/agents/run/${missionId}`, { method: 'POST' });
  }

  getEvaluationMetrics() {
    return this.request<EvaluationRun[]>('/evaluation/metrics');
  }

  runEvaluationBenchmark() {
    return this.request<EvaluationRun>('/evaluation/run-benchmark', { method: 'POST' });
  }

  listUsers() {
    return this.request<User[]>('/admin/users');
  }

  getAuditLogs() {
    return this.request<{ id: string; actor_username: string; action: string; resource_type: string; created_at: string }[]>('/admin/audit');
  }

  getPrivacySettings() {
    return this.request<PrivacySettings>('/admin/privacy');
  }

  updatePrivacySettings(payload: PrivacySettings) {
    return this.request<PrivacySettings>('/admin/privacy', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  getDownloadUrl(path: string): string {
    return `${API_BASE}${path}`;
  }
}

export const apiClient = new ApiClient();
