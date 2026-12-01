import React, { useState } from 'react';
import { AlertTriangle, Bot, CheckCircle2, Play, ShieldAlert } from 'lucide-react';
import { apiClient } from '../api/client';
import { AgentPlanResponse, Mission } from '../types';
import { SeverityBadge } from '../components/common/Badge';

interface AgenticPlanningPageProps {
  mission: Mission;
  agentPlan: AgentPlanResponse;
  backendConnected: boolean;
  onPlanUpdated: (plan: AgentPlanResponse) => void;
  onNotify: (type: 'success' | 'warning' | 'error' | 'info', title: string, message: string) => void;
}

export const AgenticPlanningPage: React.FC<AgenticPlanningPageProps> = ({
  mission,
  agentPlan,
  backendConnected,
  onPlanUpdated,
  onNotify,
}) => {
  const [running, setRunning] = useState(false);

  const handleRerunAgents = async () => {
    setRunning(true);
    if (!backendConnected) {
      setTimeout(() => {
        setRunning(false);
        onNotify('info', 'Demo Agents Re-Evaluated', 'Refreshed 5-agent reasoning pipeline in offline demo mode.');
      }, 600);
      return;
    }
    try {
      const updated = await apiClient.runAgentPlan(mission.id);
      onPlanUpdated(updated);
      onNotify('success', 'Agentic Plan Updated', `5 agents completed coordination in ${updated.execution_time_ms} ms.`);
    } catch (err) {
      onNotify('error', 'Agent Execution Failed', err instanceof Error ? err.message : 'Unable to run agent pipeline');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-navy-900 text-white rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emergency-400">
            <Bot className="w-4 h-4" />
            Multi-Agent Orchestration Pipeline — {mission.mission_code}
          </div>
          <h3 className="text-lg font-bold mt-1">Explainable Emergency Response Planning</h3>
          <p className="text-xs text-slate-300 mt-1 max-w-3xl">{agentPlan.notice}</p>
        </div>
        <button
          onClick={handleRerunAgents}
          disabled={running}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emergency-500 hover:bg-emergency-600 disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider"
        >
          <Play className="w-4 h-4" />
          {running ? 'Orchestrating 5 Agents...' : 'Re-Run 5-Agent Pipeline'}
        </button>
      </div>

      {/* 5-Agent Collaboration Flow */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
        {agentPlan.agent_steps.map((step) => (
          <div
            key={step.agent_number}
            className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="px-2 py-0.5 rounded bg-navy-900 text-white text-[11px] font-bold">
                  Agent {step.agent_number}
                </span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              </div>
              <h4 className="text-sm font-bold text-navy-900">{step.agent_name}</h4>
              <p className="text-[11px] text-slate-500 mb-2">{step.role}</p>
              <p className="text-xs text-slate-700 leading-relaxed">{step.summary}</p>
            </div>

            <div className="mt-3 pt-3 border-t border-slate-100 space-y-2 text-[11px]">
              <div>
                <span className="font-bold text-navy-900">Evidence:</span>
                <ul className="list-disc pl-4 text-slate-600 mt-0.5 space-y-0.5">
                  {step.evidence.map((ev, i) => (
                    <li key={i}>{ev}</li>
                  ))}
                </ul>
              </div>
              {step.uncertainties.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded p-2 text-amber-900">
                  <span className="font-bold">Uncertainty:</span> {step.uncertainties[0]}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Global Uncertainty Disclosures */}
      {agentPlan.global_uncertainties.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-900 uppercase mb-1.5">
            <AlertTriangle className="w-4 h-4 text-emergency-600" />
            Identified Data Gaps & Uncertainties
          </div>
          <ul className="list-disc pl-5 text-xs text-amber-950 space-y-1">
            {agentPlan.global_uncertainties.map((u, idx) => (
              <li key={idx}>{u}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Actionable Recommendations */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-emergency-500" />
          Evidence-Backed Emergency Response Recommendations ({agentPlan.recommendations.length})
        </h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {agentPlan.recommendations.map((rec) => (
            <div key={rec.id} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-mono font-semibold text-slate-500">{rec.id} • {rec.target_zone}</span>
                  <h4 className="text-sm font-bold text-navy-900">{rec.title}</h4>
                </div>
                <SeverityBadge level={rec.priority} />
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">{rec.action}</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                  <p className="font-bold text-navy-900 mb-1">Supporting Evidence</p>
                  <ul className="list-disc pl-4 text-slate-600 space-y-0.5">
                    {rec.supporting_evidence.map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                </div>
                <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-2.5">
                  <p className="font-bold text-amber-900 mb-1">Uncertain Information</p>
                  <ul className="list-disc pl-4 text-amber-900 space-y-0.5">
                    {rec.uncertainties.map((u, i) => (
                      <li key={i}>{u}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] font-semibold text-slate-500">Suggested Assets:</span>
                {rec.recommended_resources.map((res, i) => (
                  <span key={i} className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-medium">
                    {res}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
