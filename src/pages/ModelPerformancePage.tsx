import React, { useEffect, useState } from 'react';
import { Activity, AlertCircle, Database, Layers } from 'lucide-react';
import { api } from '../services/api';
import type { ModelMetricsPayload } from '../types/domain';
import { PageHeader, SkeletonBlock } from '../components/ui/Common';

export function ModelPerformancePage() {
  const [metrics, setMetrics] = useState<ModelMetricsPayload | null>(null);
  const [loading, setLoading] = useState(true);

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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Model Performance & Evaluation"
        description="Transparent evaluation status for the target Siamese ResNet34 U-Net architecture. Metrics are never fabricated when weights are absent."
      />

      {/* Evaluation Status Banner */}
      <div className="surface-card flex flex-col gap-4 rounded-xl p-6 sm:flex-row sm:items-center sm:justify-between">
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
          </div>
        </div>
        <div className="text-left sm:text-right text-xs text-muted-token">
          <p>
            PyTorch Weights:{' '}
            <span className="font-semibold text-[#F97316]">
              {metrics.pytorchWeightsLoaded ? 'Loaded' : 'Not Loaded (Demo Mode)'}
            </span>
          </p>
          <p className="mt-0.5">
            Gemini Vision:{' '}
            <span className="font-semibold text-primary-token">
              {metrics.geminiVisionConfigured ? 'Available (Experimental)' : 'Not Configured'}
            </span>
          </p>
        </div>
      </div>

      {/* Honest Null Metric Tiles */}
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
                  <th className="px-5 py-3 text-right">Support</th>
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
                    <td className="px-5 py-3 text-right font-mono text-muted-token">
                      {row.support ?? '—'}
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
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">F1-Score</th>
                  <th className="px-5 py-3 text-right">Samples</th>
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
                    <td className="px-5 py-3 text-right font-mono text-muted-token">
                      {row.sampleCount ?? '—'}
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
            Verification & Evidence Notes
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
