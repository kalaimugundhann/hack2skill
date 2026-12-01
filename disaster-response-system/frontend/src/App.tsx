import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { apiClient } from './api/client';
import {
  DEMO_AGENT_PLAN,
  DEMO_DAMAGE,
  DEMO_DASHBOARD,
  DEMO_DETECTIONS,
  DEMO_EVALUATION,
  DEMO_MISSIONS,
  DEMO_RESOURCES,
} from './data/demoDataset';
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
  NavTab,
  User,
} from './types';
import { Sidebar } from './components/Layout/Sidebar';
import { Header } from './components/Layout/Header';
import { LoadingSpinner } from './components/common/LoadingSpinner';
import { ToastMessage, ToastStack } from './components/common/Toast';
import { DashboardPage } from './pages/DashboardPage';
import { MediaAnalysisPage } from './pages/MediaAnalysisPage';
import { GeoreferencingPage } from './pages/GeoreferencingPage';
import { DamageAssessmentPage } from './pages/DamageAssessmentPage';
import { InteractiveGISPage } from './pages/InteractiveGISPage';
import { AgenticPlanningPage } from './pages/AgenticPlanningPage';
import { MissionsPage } from './pages/MissionsPage';
import { ReportsPage } from './pages/ReportsPage';
import { EvaluationPage } from './pages/EvaluationPage';
import { AdminPage } from './pages/AdminPage';
import { LoginModal } from './pages/LoginModal';

const TAB_TITLES: Record<NavTab, string> = {
  dashboard: 'Command Dashboard',
  missions: 'Disaster Mission Management',
  media: 'Satellite & UAV Image/Video AI Analysis',
  georeferencing: 'Georeferencing & Coordinate Projection',
  damage: 'AI Disaster Damage Assessment',
  gis: 'Interactive Full-Screen GIS Map',
  agents: 'Agentic AI Emergency Response Planning',
  reports: 'Analytics & Disaster Reports',
  evaluation: 'Model Accuracy & Georeferencing Evaluation',
  admin: 'Admin, RBAC & Privacy Controls',
};

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [backendConnected, setBackendConnected] = useState(false);
  const [isDemoAiMode, setIsDemoAiMode] = useState(true);
  const [storageMode, setStorageMode] = useState('offline_browser_demo');

  const [missions, setMissions] = useState<Mission[]>(DEMO_MISSIONS);
  const [selectedMissionId, setSelectedMissionId] = useState<string>(DEMO_MISSIONS[0].id);
  const [summary, setSummary] = useState<DashboardSummary>(DEMO_DASHBOARD);
  const [detections, setDetections] = useState<DetectionRecord[]>(DEMO_DETECTIONS);
  const [resources, setResources] = useState<EmergencyResource[]>(DEMO_RESOURCES);
  const [damage, setDamage] = useState<DamageAssessment | null>(DEMO_DAMAGE);
  const [agentPlan, setAgentPlan] = useState<AgentPlanResponse>(DEMO_AGENT_PLAN);
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>([]);
  const [evaluations, setEvaluations] = useState<EvaluationRun[]>([DEMO_EVALUATION]);

  const [user, setUser] = useState<User | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, message: string) => {
      const id = `${Date.now()}-${Math.random()}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5000);
    },
    []
  );

  const loadMissionContext = useCallback(
    async (missionId: string, isOnline: boolean) => {
      if (!isOnline) {
        setDetections(DEMO_DETECTIONS.filter((d) => d.mission_id === missionId));
        setDamage(missionId === 'msn-001' ? DEMO_DAMAGE : null);
        setAgentPlan(DEMO_AGENT_PLAN);
        return;
      }
      try {
        const missionObj = missions.find((m) => m.id === missionId);
        const [dets, resList, dmg, plan, media] = await Promise.all([
          apiClient.listDetections({ mission_id: missionId }),
          apiClient.listResources(missionObj?.center_lat, missionObj?.center_lon),
          apiClient.getMissionDamage(missionId).catch(() => null),
          apiClient.getAgentPlan(missionId).catch(() => DEMO_AGENT_PLAN),
          apiClient.listMedia(missionId).catch(() => []),
        ]);
        setDetections(dets);
        setResources(resList);
        setDamage(dmg);
        setAgentPlan(plan);
        setMediaAssets(media);
      } catch {
        // ignore transient errors
      }
    },
    [missions]
  );

  const bootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const health = await apiClient.health();
      setBackendConnected(true);
      setIsDemoAiMode(health.is_demo_ai_mode);
      setStorageMode(health.storage_mode);

      if (apiClient.getToken()) {
        apiClient.me().then(setUser).catch(() => apiClient.setToken(null));
      }

      const [dash, mList, evals, resList] = await Promise.all([
        apiClient.getDashboardSummary(),
        apiClient.listMissions(),
        apiClient.getEvaluationMetrics(),
        apiClient.listResources(),
      ]);
      setSummary(dash);
      setMissions(mList);
      setEvaluations(evals);
      setResources(resList);

      const firstId = mList[0]?.id || DEMO_MISSIONS[0].id;
      setSelectedMissionId(firstId);
      const [dets, dmg, plan, media] = await Promise.all([
        apiClient.listDetections({ mission_id: firstId }),
        apiClient.getMissionDamage(firstId).catch(() => null),
        apiClient.getAgentPlan(firstId).catch(() => DEMO_AGENT_PLAN),
        apiClient.listMedia(firstId).catch(() => []),
      ]);
      setDetections(dets);
      setDamage(dmg);
      setAgentPlan(plan);
      setMediaAssets(media);
    } catch {
      setBackendConnected(false);
      setIsDemoAiMode(true);
      setStorageMode('offline_browser_demo');
      setSummary(DEMO_DASHBOARD);
      setMissions(DEMO_MISSIONS);
      setDetections(DEMO_DETECTIONS.filter((d) => d.mission_id === DEMO_MISSIONS[0].id));
      setResources(DEMO_RESOURCES);
      setDamage(DEMO_DAMAGE);
      setAgentPlan(DEMO_AGENT_PLAN);
      setEvaluations([DEMO_EVALUATION]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const handleSelectMission = useCallback(
    (id: string) => {
      setSelectedMissionId(id);
      loadMissionContext(id, backendConnected);
    },
    [backendConnected, loadMissionContext]
  );

  const activeMission = useMemo(
    () => missions.find((m) => m.id === selectedMissionId) || missions[0] || DEMO_MISSIONS[0],
    [missions, selectedMissionId]
  );

  const filteredMissions = useMemo(() => {
    if (!searchQuery.trim()) return missions;
    const q = searchQuery.toLowerCase();
    return missions.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.location_name.toLowerCase().includes(q) ||
        m.mission_code.toLowerCase().includes(q) ||
        m.disaster_type.toLowerCase().includes(q)
    );
  }, [missions, searchQuery]);

  const handleAnalysisComplete = async (res: MediaAnalysisResponse) => {
    setMediaAssets((prev) => [res.media, ...prev]);
    if (!backendConnected) {
      setDetections((prev) => [...res.detections, ...prev]);
      return;
    }
    const [dash, mList] = await Promise.all([apiClient.getDashboardSummary(), apiClient.listMissions()]);
    setSummary(dash);
    setMissions(mList);
    await loadMissionContext(activeMission.id, true);
  };

  const handleMissionCreated = async (created: Mission) => {
    setMissions((prev) => [created, ...prev]);
    setSelectedMissionId(created.id);
    if (backendConnected) {
      const dash = await apiClient.getDashboardSummary();
      setSummary(dash);
      await loadMissionContext(created.id, true);
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-100 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelect={setActiveTab}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header
          title={TAB_TITLES[activeTab]}
          missions={missions}
          selectedMissionId={activeMission.id}
          onSelectMission={handleSelectMission}
          backendConnected={backendConnected}
          isDemoAiMode={isDemoAiMode}
          storageMode={storageMode}
          user={user}
          onOpenLogin={() => setLoginOpen(true)}
          onLogout={() => {
            apiClient.setToken(null);
            setUser(null);
            notify('info', 'Signed Out', 'Session cleared.');
          }}
          onToggleMobileMenu={() => setMobileOpen(true)}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        <main className="flex-1 p-4 lg:p-6 overflow-y-auto">
          {loading ? (
            <LoadingSpinner label="Initializing DRISHTI Disaster Intelligence Workspace..." />
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardPage
                  summary={summary}
                  missions={filteredMissions}
                  activeMission={activeMission}
                  detections={detections}
                  resources={resources}
                  damage={damage}
                  onSelectMission={handleSelectMission}
                  onNavigate={setActiveTab}
                />
              )}
              {activeTab === 'missions' && (
                <MissionsPage
                  missions={filteredMissions}
                  activeMissionId={activeMission.id}
                  backendConnected={backendConnected}
                  onSelectMission={handleSelectMission}
                  onMissionCreated={handleMissionCreated}
                  onNavigate={setActiveTab}
                  onNotify={notify}
                />
              )}
              {activeTab === 'media' && (
                <MediaAnalysisPage
                  mission={activeMission}
                  backendConnected={backendConnected}
                  onAnalysisComplete={handleAnalysisComplete}
                  onNotify={notify}
                />
              )}
              {activeTab === 'georeferencing' && (
                <GeoreferencingPage
                  mission={activeMission}
                  detections={detections}
                  resources={resources}
                  backendConnected={backendConnected}
                  onNotify={notify}
                />
              )}
              {activeTab === 'damage' && (
                <DamageAssessmentPage mission={activeMission} damage={damage} />
              )}
              {activeTab === 'gis' && (
                <InteractiveGISPage
                  mission={activeMission}
                  missions={missions}
                  detections={detections}
                  resources={resources}
                  damage={damage}
                  onSelectMission={handleSelectMission}
                />
              )}
              {activeTab === 'agents' && (
                <AgenticPlanningPage
                  mission={activeMission}
                  agentPlan={agentPlan}
                  backendConnected={backendConnected}
                  onPlanUpdated={setAgentPlan}
                  onNotify={notify}
                />
              )}
              {activeTab === 'reports' && (
                <ReportsPage
                  mission={activeMission}
                  detections={detections}
                  damage={damage}
                  agentPlan={agentPlan}
                  mediaAssets={mediaAssets}
                  backendConnected={backendConnected}
                />
              )}
              {activeTab === 'evaluation' && (
                <EvaluationPage
                  evaluations={evaluations}
                  backendConnected={backendConnected}
                  onBenchmarkComplete={(run) => setEvaluations((prev) => [run, ...prev])}
                  onNotify={notify}
                />
              )}
              {activeTab === 'admin' && (
                <AdminPage
                  currentUser={user}
                  backendConnected={backendConnected}
                  storageMode={storageMode}
                  aiMode={summary.ai_mode}
                  onNotify={notify}
                />
              )}
            </>
          )}
        </main>
      </div>

      <LoginModal
        open={loginOpen}
        backendConnected={backendConnected}
        onClose={() => setLoginOpen(false)}
        onSuccess={setUser}
        onNotify={notify}
      />

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
};

export default App;
