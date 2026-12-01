import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, Gauge, Play, Target } from 'lucide-react';
import { apiClient } from '../api/client';
import { EvaluationRun } from '../types';
import { StatCard } from '../components/common/StatCard';

interface EvaluationPageProps {
  evaluations: EvaluationRun[];
  backendConnected: boolean;
  onBenchmarkComplete: (run: EvaluationRun) => void;
  onNotify: (type: 'success' | 'warning' | 'error' | 'info', title: string, message: string) => void;
}

export const EvaluationPage: React.FC<EvaluationPageProps> = ({
  evaluations,
  backendConnected,
  onBenchmarkComplete,
  onNotify,
}) => {
  const [running, setRunning] = useState(false);
  const latest = evaluations[0];

  const handleRunBenchmark = async () => {
    if (!backendConnected) {
      onNotify(
        'warning',
        'Backend Required for Measurement',
        'Start the FastAPI backend so accuracy and positional error can be measured against ground_truth_eval.json.'
      );
      return;
    }
    setRunning(true);
    try {
      const res = await apiClient.runEvaluationBenchmark();
      onBenchmarkComplete(res);
      onNotify('success', 'Benchmark Completed', `Mean positional error: ${res.mean_positional_error_m ?? 'N/A'} m.`);
    } catch (err) {
      onNotify('error', 'Benchmark Failed', err instanceof Error ? err.message : 'Server error');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-navy-900 text-white rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emergency-400">
            <Gauge className="w-4 h-4" />
            Accuracy, Precision & Georeferencing Evaluation
          </div>
          <h3 className="text-lg font-bold mt-1">Target Mean Positional Error: ≤ 10.0 metres</h3>
          <p className="text-xs text-slate-300 mt-1 max-w-3xl">
            Metrics below are reported strictly from verified benchmark evaluations against ground-truth coordinates. Unmeasured runs remain blank rather than estimated.
          </p>
        </div>
        <button
          onClick={handleRunBenchmark}
          disabled={running}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emergency-500 hover:bg-emergency-600 disabled:opacity-50 text-white text-xs font-bold uppercase"
        >
          <Play className="w-4 h-4" />
          {running ? 'Running Benchmark...' : 'Run Ground-Truth Benchmark'}
        </button>
      </div>

      {latest && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <StatCard
              label="Detection Precision"
              value={latest.precision_score != null ? `${(latest.precision_score * 100).toFixed(1)}%` : 'Unmeasured'}
              sublabel={latest.ground_truth_verified ? 'Against benchmark GT' : 'Needs GT coordinates'}
              icon={Target}
              accent="navy"
            />
            <StatCard
              label="Detection Recall"
              value={latest.recall_score != null ? `${(latest.recall_score * 100).toFixed(1)}%` : 'Unmeasured'}
              sublabel={`F1: ${latest.f1_score != null ? (latest.f1_score * 100).toFixed(1) + '%' : 'N/A'}`}
              icon={CheckCircle2}
              accent="sky"
            />
            <StatCard
              label="Mean Positional Error"
              value={latest.mean_positional_error_m != null ? `${latest.mean_positional_error_m} m` : 'Unmeasured'}
              sublabel={`Target ≤ ${latest.target_error_m} m`}
              icon={Gauge}
              accent={latest.meets_target ? 'emerald' : 'orange'}
            />
            <StatCard
              label="Georef Within 10m"
              value={latest.georeferencing_accuracy_pct != null ? `${latest.georeferencing_accuracy_pct}%` : 'Unmeasured'}
              sublabel={`${latest.sample_count} scenes evaluated`}
              icon={Target}
              accent="emerald"
            />
            <StatCard
              label="Avg Processing Time"
              value={latest.avg_processing_time_ms != null ? `${latest.avg_processing_time_ms} ms` : 'Unmeasured'}
              sublabel={`Avg Conf: ${latest.avg_model_confidence != null ? (latest.avg_model_confidence * 100).toFixed(1) + '%' : 'N/A'}`}
              icon={Clock}
              accent="navy"
            />
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex items-start gap-3">
            <AlertCircle className={`w-5 h-5 shrink-0 mt-0.5 ${latest.meets_target ? 'text-emerald-600' : 'text-amber-600'}`} />
            <div className="text-xs text-slate-700">
              <p className="font-bold text-navy-900">Evaluation Notes ({latest.dataset_name})</p>
              <p className="mt-1">{latest.notes}</p>
            </div>
          </div>
        </>
      )}

      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm overflow-x-auto">
        <h4 className="text-sm font-bold text-navy-900 mb-3">Evaluation History</h4>
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500 uppercase">
              <th className="py-2 pr-3">Dataset</th>
              <th className="py-2 pr-3">GT Verified</th>
              <th className="py-2 pr-3">Precision</th>
              <th className="py-2 pr-3">Recall</th>
              <th className="py-2 pr-3">Mean Error (m)</th>
              <th className="py-2 pr-3">Target (≤10m)</th>
              <th className="py-2">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {evaluations.map((ev) => (
              <tr key={ev.id}>
                <td className="py-2.5 pr-3 font-semibold text-navy-900">{ev.dataset_name}</td>
                <td className="py-2.5 pr-3">{ev.ground_truth_verified ? 'Yes (Fixture)' : 'No'}</td>
                <td className="py-2.5 pr-3">{ev.precision_score != null ? `${(ev.precision_score * 100).toFixed(1)}%` : 'N/A'}</td>
                <td className="py-2.5 pr-3">{ev.recall_score != null ? `${(ev.recall_score * 100).toFixed(1)}%` : 'N/A'}</td>
                <td className="py-2.5 pr-3 font-mono font-semibold">{ev.mean_positional_error_m ?? 'Unmeasured'}</td>
                <td className="py-2.5 pr-3">
                  {ev.meets_target === true ? (
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">PASS</span>
                  ) : ev.meets_target === false ? (
                    <span className="px-2 py-0.5 rounded bg-red-100 text-red-800 font-semibold">FAIL</span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600">UNMEASURED</span>
                  )}
                </td>
                <td className="py-2.5 text-slate-500">{new Date(ev.evaluated_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
