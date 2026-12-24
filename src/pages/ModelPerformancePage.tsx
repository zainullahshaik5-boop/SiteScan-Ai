import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Database,
  Layers,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { api, ApiError } from '../services/api';
import type { ModelMetricsPayload } from '../types/domain';
import { PageHeader, SkeletonBlock } from '../components/ui/Common';

export function ModelPerformancePage() {
  const [metrics, setMetrics] = useState<ModelMetricsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkingGemini, setCheckingGemini] = useState(false);
  const [geminiCheck, setGeminiCheck] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    void api
      .getModelMetrics()
      .then((res) => {
        if (active) setMetrics(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleVerifyGemini = async () => {
    setCheckingGemini(true);
    setGeminiCheck(null);
    try {
      const res = await api.verifyGemini();
      setGeminiCheck({
        ok: true,
        message: `Connected · ${res.model} responded in ${res.latencyMs} ms`,
      });
    } catch (err) {
      setGeminiCheck({
        ok: false,
        message:
          err instanceof ApiError
            ? err.message
            : 'Unable to verify Gemini Vision on the backend server.',
      });
    } finally {
      setCheckingGemini(false);
    }
  };

  if (loading) {
    return <SkeletonBlock className="h-[460px] w-full" />;
  }

  if (!metrics) {
    return (
      <div className="surface-card rounded-xl p-8 text-center text-sm text-muted-token">
        Unable to retrieve model evaluation metadata.
      </div>
    );
  }

  const summaryItems = [
    { label: 'Overall Accuracy', value: metrics.metrics.accuracy },
    { label: 'Macro Precision', value: metrics.metrics.precision },
    { label: 'Macro Recall', value: metrics.metrics.recall },
    { label: 'Macro F1-Score', value: metrics.metrics.f1Score },
    { label: 'Mean IoU', value: metrics.metrics.meanIoU },
  ];

  const ws = metrics.workspaceStats;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Model Performance & Evaluation"
        description="Transparent evaluation status for the target Siamese ResNet34 U-Net architecture alongside live server-side Gemini Vision status and observed workspace activity."
      />

      {/* Evaluation Status & Live Gemini Vision Banner */}
      <div className="surface-card flex flex-col gap-5 rounded-xl p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#F97316]/15 text-[#F97316]">
            <AlertCircle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold text-primary-token">
              Evaluation Status: {metrics.evaluationStatus}
            </h2>
            <p className="mt-1 text-xs text-muted-token leading-relaxed">
              {metrics.architecture} · Target Dataset: {metrics.dataset}
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <span className="text-muted-token">
                PyTorch Weights:{' '}
                <strong className="text-[#F97316]">
                  {metrics.pytorchWeightsLoaded ? 'Loaded' : 'Not Loaded (Demo Mode)'}
                </strong>
              </span>
              <span className="text-muted-token">
                Gemini Vision:{' '}
                <strong
                  className={
                    metrics.geminiVisionConfigured ? 'text-[#22C55E]' : 'text-primary-token'
                  }
                >
                  {metrics.geminiVisionConfigured
                    ? 'Configured on Server (gemini-helium)'
                    : 'Not Configured on This Host'}
                </strong>
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {metrics.geminiVisionConfigured && (
            <>
              <button
                type="button"
                onClick={() => void handleVerifyGemini()}
                disabled={checkingGemini}
                className="inline-flex items-center gap-2 rounded-lg border border-hairline surface-elevated px-4 py-2 text-xs font-medium text-primary-token hover:border-[#36D6F5]/50 transition-colors disabled:opacity-60"
              >
                {checkingGemini ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-token" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-accent-token" />
                )}
                <span>{checkingGemini ? 'Testing...' : 'Test Gemini Vision'}</span>
              </button>
              <Link
                to="/assessments/new"
                className="btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold"
              >
                <span>Run Vision Assessment</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Live Gemini check feedback */}
      {geminiCheck && (
        <div
          className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium ${
            geminiCheck.ok
              ? 'border-[#22C55E]/40 bg-[#22C55E]/10 text-emerald-800 dark:text-[#86EFAC]'
              : 'border-[#EF4444]/40 bg-[#EF4444]/10 text-red-700 dark:text-[#FCA5A5]'
          }`}
        >
          {geminiCheck.ok ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{geminiCheck.message}</span>
        </div>
      )}

      {/* Honest Null Metric Tiles (Held-out xBD Benchmark) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {summaryItems.map((item) => (
          <div key={item.label} className="surface-card rounded-xl p-5">
            <p className="text-xs text-muted-token">{item.label}</p>
            <p className="mt-2 font-mono text-lg font-semibold text-primary-token">
              {item.value !== null ? `${(item.value * 100).toFixed(1)}%` : 'Not Yet Evaluated'}
            </p>
          </div>
        ))}
      </div>

      {/* Live Observed Workspace Telemetry */}
      {ws && (
        <div className="surface-card rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-primary-token">
                Observed Workspace Activity
              </h3>
              <p className="mt-0.5 text-xs text-muted-token">
                Real counts from your saved assessments — distinct from held-out xBD benchmark scores.
              </p>
            </div>
            <span className="font-mono text-[11px] text-muted-token">
              {ws.totalAssessments} total assessment{ws.totalAssessments === 1 ? '' : 's'}
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="surface-elevated rounded-lg p-4">
              <p className="text-xs text-muted-token">Gemini Vision Runs</p>
              <p className="mt-1 font-mono text-xl font-semibold text-primary-token tabular-nums">
                {ws.geminiVisionRuns}
              </p>
            </div>
            <div className="surface-elevated rounded-lg p-4">
              <p className="text-xs text-muted-token">Demo Sample Runs</p>
              <p className="mt-1 font-mono text-xl font-semibold text-primary-token tabular-nums">
                {ws.demoRuns}
              </p>
            </div>
            <div className="surface-elevated rounded-lg p-4">
              <p className="text-xs text-muted-token">Footprints Logged</p>
              <p className="mt-1 font-mono text-xl font-semibold text-primary-token tabular-nums">
                {ws.totalBuildings}
              </p>
            </div>
            <div className="surface-elevated rounded-lg p-4">
              <p className="text-xs text-muted-token">Reviewed / Flagged</p>
              <p className="mt-1 font-mono text-xl font-semibold text-primary-token tabular-nums">
                {ws.reviewedBuildings} / {ws.flaggedBuildings}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Per-Class Evaluation Table */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="surface-card overflow-hidden rounded-xl">
          <div className="flex items-center gap-2 border-b border-hairline px-5 py-4">
            <Layers className="h-4 w-4 text-accent-token" />
            <h3 className="font-display text-sm font-semibold text-primary-token">
              Per-Class Metrics (xBD 4-Class Scale)
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-hairline text-muted-token">
                <tr>
                  <th className="px-5 py-3">Class</th>
                  <th className="px-4 py-3 text-right">Precision</th>
                  <th className="px-4 py-3 text-right">Recall</th>
                  <th className="px-4 py-3 text-right">F1</th>
                  <th className="px-5 py-3 text-right">Observed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {metrics.perClassMetrics.map((row) => (
                  <tr key={row.damageClass}>
                    <td className="px-5 py-3 font-medium text-primary-token">{row.label}</td>
                    <td className="px-4 py-3 text-right font-mono text-muted-token">
                      {row.precision ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-muted-token">
                      {row.recall ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-muted-token">
                      {row.f1Score ?? '—'}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-secondary-token tabular-nums">
                      {ws ? ws.observedClassCounts[row.damageClass] ?? 0 : row.support ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="surface-card overflow-hidden rounded-xl">
          <div className="flex items-center gap-2 border-b border-hairline px-5 py-4">
            <Activity className="h-4 w-4 text-accent-token" />
            <h3 className="font-display text-sm font-semibold text-primary-token">
              Cross-Disaster Category Matrix
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-hairline text-muted-token">
                <tr>
                  <th className="px-5 py-3">Disaster Category</th>
                  <th className="px-4 py-3">Benchmark</th>
                  <th className="px-4 py-3 text-right">F1-Score</th>
                  <th className="px-5 py-3 text-right">Observed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {metrics.disasterCategoryEvaluation.map((row) => (
                  <tr key={row.disasterType}>
                    <td className="px-5 py-3 font-medium text-primary-token">{row.label}</td>
                    <td className="px-4 py-3 text-[#F97316] font-medium">{row.status}</td>
                    <td className="px-4 py-3 text-right font-mono text-muted-token">
                      {row.f1Score ?? '—'}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-secondary-token tabular-nums">
                      {ws ? ws.observedDisasterCounts[row.disasterType] ?? 0 : row.sampleCount ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Transparency Notes */}
      <div className="surface-card rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-accent-token" />
          <h3 className="font-display text-sm font-semibold text-primary-token">
            Verification &amp; Evidence Notes
          </h3>
        </div>
        <ul className="space-y-2 text-sm text-secondary-token list-disc pl-5">
          {metrics.notes.map((note) => (
            <li key={note} className="leading-relaxed">
              {note}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
