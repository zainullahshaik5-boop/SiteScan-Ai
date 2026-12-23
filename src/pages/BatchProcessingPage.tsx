import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Layers,
  Pause,
  Play,
  Plus,
  RotateCw,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { api, ApiError } from '../services/api';
import type { BatchJob, SampleImagePair } from '../types/domain';
import { DisclaimerBanner, EmptyState, PageHeader, SkeletonBlock } from '../components/ui/Common';

export function BatchProcessingPage() {
  const navigate = useNavigate();
  const { notify } = useToast();

  const [batches, setBatches] = useState<BatchJob[]>([]);
  const [samples, setSamples] = useState<SampleImagePair[]>([]);
  const [loading, setLoading] = useState(true);

  const [showCreate, setShowCreate] = useState(false);
  const [batchName, setBatchName] = useState('Coastal & Harbor Evaluation Batch');
  const [batchMode, setBatchMode] = useState<'demo_sample' | 'gemini_vision'>('demo_sample');
  const [selectedPairs, setSelectedPairs] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [bRes, sRes] = await Promise.all([api.getBatches(), api.getSamples()]);
      setBatches(bRes.batches);
      setSamples(sRes.samples);
      setSelectedPairs((prev) =>
        prev.length > 0 ? prev : sRes.samples.map((s) => s.id)
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Poll backend while any batch is actively running
  useEffect(() => {
    const hasRunning = batches.some((b) => b.status === 'running' || b.status === 'queued');
    if (!hasRunning) return;
    const timer = window.setInterval(() => {
      void api.getBatches().then((res) => setBatches(res.batches));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [batches]);

  const handleTogglePair = (id: string) => {
    setSelectedPairs((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchName.trim() || selectedPairs.length === 0) {
      notify('Missing details', 'Provide a batch name and select at least one pair.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.createBatch({
        name: batchName.trim(),
        mode: batchMode,
        samplePairIds: selectedPairs,
      });
      setBatches((prev) => [res.batch, ...prev]);
      setShowCreate(false);
      notify('Batch queued', `${res.batch.totalItems} pair(s) added to backend queue.`, 'success');
    } catch (err) {
      notify('Batch creation failed', err instanceof ApiError ? err.message : 'Try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAction = async (id: string, action: 'pause' | 'resume' | 'retry_failed') => {
    try {
      const res = await api.batchAction(id, action);
      setBatches((prev) => prev.map((b) => (b.id === id ? res.batch : b)));
      notify('Queue updated', `Batch status: ${res.batch.status}.`, 'info');
    } catch (err) {
      notify('Action failed', err instanceof ApiError ? err.message : 'Try again.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <SkeletonBlock className="h-24 w-full" />
        <SkeletonBlock className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Batch Processing"
        description="Queue multiple pre/post satellite image pairs with persisted progress tracking, pause/resume, and failed-job retry."
        actions={
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold"
          >
            <Plus className="h-4 w-4" />
            <span>New Batch Job</span>
          </button>
        }
      />

      {showCreate && (
        <form onSubmit={handleCreate} className="surface-card space-y-4 rounded-xl p-6">
          <h2 className="font-display text-base font-semibold text-primary-token">
            Create Batch Processing Job
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="batch-name" className="mb-1.5 block text-xs font-medium text-secondary-token">
                Batch Name
              </label>
              <input
                id="batch-name"
                type="text"
                value={batchName}
                onChange={(e) => setBatchName(e.target.value)}
                className="w-full rounded-lg border border-hairline surface-canvas px-3.5 py-2 text-sm text-primary-token focus:border-[#36D6F5] focus:outline-none"
                required
              />
            </div>
            <div>
              <label htmlFor="batch-mode" className="mb-1.5 block text-xs font-medium text-secondary-token">
                Execution Mode
              </label>
              <select
                id="batch-mode"
                value={batchMode}
                onChange={(e) => setBatchMode(e.target.value as 'demo_sample' | 'gemini_vision')}
                className="w-full rounded-lg border border-hairline surface-canvas px-3.5 py-2 text-sm text-primary-token focus:border-[#36D6F5] focus:outline-none"
              >
                <option value="demo_sample">Demo Sample Mode (Synthetic Annotations)</option>
                <option value="gemini_vision">Gemini Vision (Requires GEMINI_API_KEY)</option>
              </select>
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-medium text-secondary-token">Select Image Pairs</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {samples.map((s) => {
                const checked = selectedPairs.includes(s.id);
                return (
                  <label
                    key={s.id}
                    className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${
                      checked ? 'border-[#36D6F5] bg-accent-soft' : 'border-hairline surface-elevated'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleTogglePair(s.id)}
                      className="mt-0.5 accent-[#36D6F5]"
                    />
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold text-primary-token">{s.title}</span>
                      <span className="block text-[11px] text-muted-token capitalize">
                        {s.disasterType} · {s.polygons.length} regions
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-lg border border-hairline px-4 py-2 text-xs font-medium text-secondary-token hover:surface-elevated"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-60"
            >
              {submitting ? 'Starting...' : `Start Batch (${selectedPairs.length})`}
            </button>
          </div>
        </form>
      )}

      {batches.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-5 w-5" />}
          title="No batch jobs queued"
          description="Create a batch job to process multiple satellite pairs sequentially."
        />
      ) : (
        <div className="space-y-4">
          {batches.map((batch) => {
            const pct =
              batch.totalItems > 0
                ? Math.round(((batch.completedItems + batch.failedItems) / batch.totalItems) * 100)
                : 0;
            return (
              <div key={batch.id} className="surface-card rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-semibold text-primary-token">
                      {batch.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-muted-token tabular-nums">
                      {batch.mode === 'demo_sample' ? 'Demo Mode' : 'Gemini Vision'} ·{' '}
                      {batch.completedItems}/{batch.totalItems} completed
                      {batch.failedItems > 0 ? ` · ${batch.failedItems} failed` : ''} ·{' '}
                      <span className="capitalize font-medium text-primary-token">
                        {batch.status.replace(/_/g, ' ')}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {batch.status === 'running' && (
                      <button
                        type="button"
                        onClick={() => void handleAction(batch.id, 'pause')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-hairline px-3 py-1.5 text-xs font-medium text-secondary-token hover:surface-elevated"
                      >
                        <Pause className="h-3.5 w-3.5" />
                        <span>Pause</span>
                      </button>
                    )}
                    {batch.status === 'paused' && (
                      <button
                        type="button"
                        onClick={() => void handleAction(batch.id, 'resume')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#36D6F5]/40 bg-accent-soft px-3 py-1.5 text-xs font-medium text-accent-token"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>Resume</span>
                      </button>
                    )}
                    {batch.failedItems > 0 && (
                      <button
                        type="button"
                        onClick={() => void handleAction(batch.id, 'retry_failed')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#F97316]/40 bg-[#F97316]/10 px-3 py-1.5 text-xs font-medium text-[#F97316]"
                      >
                        <RotateCw className="h-3.5 w-3.5" />
                        <span>Retry Failed</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="h-2 w-full overflow-hidden rounded-full surface-elevated">
                  <div
                    className="h-full rounded-full bg-[#36D6F5] transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="divide-y divide-hairline">
                  {batch.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-primary-token truncate">{item.title}</p>
                        {item.errorMessage && (
                          <p className="mt-0.5 text-[#EF4444]">{item.errorMessage}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={`capitalize font-medium ${
                            item.status === 'completed'
                              ? 'text-[#22C55E]'
                              : item.status === 'failed'
                              ? 'text-[#EF4444]'
                              : item.status === 'processing'
                              ? 'text-accent-token'
                              : 'text-muted-token'
                          }`}
                        >
                          {item.status}
                        </span>
                        {item.assessmentId && (
                          <button
                            type="button"
                            onClick={() => navigate(`/analysis/${item.assessmentId}`)}
                            className="inline-flex items-center gap-1 text-accent-token hover:underline"
                          >
                            <span>View</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <DisclaimerBanner compact />
    </div>
  );
}
