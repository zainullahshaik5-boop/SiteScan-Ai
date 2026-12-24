import type {
  ActivityEvent,
  Assessment,
  BatchJob,
  BuildingPolygon,
  HealthStatus,
  ModelMetricsPayload,
  PriorityWeights,
  PriorityZone,
  SampleImagePair,
  SystemSettings,
} from '../types/domain';
import { demoFallback } from './demoFallback';

let staticDemoMode = false;
const staticDemoListeners = new Set<(active: boolean) => void>();

function enableStaticDemoMode(): void {
  if (!staticDemoMode) {
    staticDemoMode = true;
    staticDemoListeners.forEach((fn) => fn(true));
  }
}

export function isStaticDemoMode(): boolean {
  return staticDemoMode;
}

export function subscribeStaticDemoMode(listener: (active: boolean) => void): () => void {
  staticDemoListeners.add(listener);
  return () => {
    staticDemoListeners.delete(listener);
  };
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const API_BASE = (
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) ||
  ''
).replace(/\/$/, '');

function apiUrl(path: string): string {
  return API_BASE ? `${API_BASE}${path}` : path;
}

function isHtmlText(text: string): boolean {
  const trimmed = text.trimStart().toLowerCase();
  return trimmed.startsWith('<!doctype') || trimmed.startsWith('<html') || trimmed.startsWith('<head') || trimmed.startsWith('<');
}

/**
 * Static SPA hosts (Netlify/Vercel/Cloudflare Pages) often rewrite /api/* to index.html
 * with HTTP 200 (text/html) or HTTP 404 (text/html). Detect those before calling JSON.parse().
 */
async function isMissingBackendResponse(res: Response): Promise<boolean> {
  const ct = (res.headers.get('content-type') || '').toLowerCase();

  // Any HTML response on an /api/* endpoint means an SPA fallback answered instead of an API server.
  if (ct.includes('text/html') || ct.includes('application/xhtml+xml')) {
    return true;
  }

  // Generic 404/405 without our Express JSON error shape also indicates no mounted backend.
  if (res.status === 404 || res.status === 405) {
    if (!ct.includes('application/json')) return true;
    try {
      const clone = res.clone();
      const data = (await clone.json()) as { error?: unknown };
      return typeof data?.error !== 'string';
    } catch {
      return true;
    }
  }

  // If Content-Type is missing/unexpected on a 2xx response, peek safely for HTML markup.
  if (res.ok && !ct.includes('application/json')) {
    try {
      const text = await res.clone().text();
      if (!text.trim() || isHtmlText(text)) return true;
    } catch {
      return true;
    }
  }

  return false;
}

async function runFallback<T>(fallback: () => T | Promise<T>): Promise<T> {
  enableStaticDemoMode();
  try {
    return await fallback();
  } catch (err) {
    throw new ApiError(
      err instanceof Error ? err.message : 'Workspace action failed.',
      400
    );
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  fallback?: () => T | Promise<T>
): Promise<T> {
  if (staticDemoMode && fallback && path !== '/api/health') {
    return runFallback(fallback);
  }

  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('Accept', 'application/json');

  let res: Response;
  try {
    res = await fetch(apiUrl(path), { ...options, headers });
  } catch {
    if (fallback) {
      return runFallback(fallback);
    }
    throw new ApiError('Unable to reach server API.', 503);
  }

  if (fallback && (await isMissingBackendResponse(res))) {
    return runFallback(fallback);
  }

  const rawText = await res.text();

  // Extra guard: if a proxy/host returned HTML body with a JSON Content-Type header
  if (fallback && isHtmlText(rawText)) {
    return runFallback(fallback);
  }

  if (!res.ok) {
    let errorMsg = `Request failed (${res.status})`;
    try {
      const data = JSON.parse(rawText) as { error?: string };
      if (data?.error) errorMsg = data.error;
    } catch {
      if (res.status === 404) {
        errorMsg = 'Backend endpoint was not found (404). Verify the API server is running.';
      }
    }
    throw new ApiError(errorMsg, res.status);
  }

  let parsed: T;
  try {
    parsed = JSON.parse(rawText) as T;
  } catch {
    if (fallback) {
      return runFallback(fallback);
    }
    throw new ApiError('Server returned an invalid JSON response.', 502);
  }

  if (staticDemoMode && path === '/api/health') {
    staticDemoMode = false;
    staticDemoListeners.forEach((fn) => fn(false));
  }

  return parsed;
}

export const api = {
  health: () => request<HealthStatus>('/api/health', {}, () => demoFallback.health()),

  getSamples: () =>
    request<{ samples: SampleImagePair[] }>('/api/images/samples', {}, () =>
      demoFallback.getSamples()
    ),
  getActivity: () =>
    request<{ activity: ActivityEvent[] }>('/api/activity', {}, () => demoFallback.getActivity()),

  getAssessments: (params?: { q?: string; disaster?: string }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.disaster && params.disaster !== 'all') qs.set('disaster', params.disaster);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ assessments: Assessment[]; total: number }>(
      `/api/assessments${suffix}`,
      {},
      () => demoFallback.getAssessments(params)
    );
  },
  getAssessment: (id: string) =>
    request<{ assessment: Assessment }>(`/api/assessments/${id}`, {}, () =>
      demoFallback.getAssessment(id)
    ),
  deleteAssessment: (id: string) =>
    request<{ ok: boolean }>(`/api/assessments/${id}`, { method: 'DELETE' }, () =>
      demoFallback.deleteAssessment(id)
    ),
  updateBuildingStatus: (
    assessmentId: string,
    buildingId: string,
    verificationStatus: BuildingPolygon['verificationStatus']
  ) =>
    request<{ assessment: Assessment; building: BuildingPolygon }>(
      `/api/assessments/${assessmentId}/buildings/${buildingId}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ verificationStatus }),
      },
      () => demoFallback.updateBuildingStatus(assessmentId, buildingId, verificationStatus)
    ),

  runPrediction: (payload: {
    title: string;
    sectorName?: string;
    disasterType: Assessment['disasterType'];
    mode: 'demo_sample' | 'gemini_vision';
    samplePairId?: string;
    preImageUrl: string;
    postImageUrl: string;
    confidenceThreshold: number;
    notes?: string;
    imageWidth?: number;
    imageHeight?: number;
  }) =>
    request<{ assessment: Assessment; disclaimer: string }>(
      '/api/predictions',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      () => demoFallback.runPrediction(payload)
    ),

  getModelMetrics: () =>
    request<ModelMetricsPayload>('/api/model/metrics', {}, () => demoFallback.getModelMetrics()),

  verifyGemini: () =>
    request<{ ok: true; model: string; latencyMs: number; checkedAt: string }>(
      '/api/model/verify-gemini',
      { method: 'POST' }
    ),

  getPriorityZones: () =>
    request<{
      zones: PriorityZone[];
      weights: PriorityWeights;
      formulaDescription: string;
    }>('/api/priority-zones', {}, () => demoFallback.getPriorityZones()),

  getBatches: () =>
    request<{ batches: BatchJob[] }>('/api/batches', {}, () => demoFallback.getBatches()),
  getBatch: (id: string) =>
    request<{ batch: BatchJob }>(`/api/batches/${id}`, {}, () => demoFallback.getBatch(id)),
  createBatch: (payload: {
    name: string;
    mode: 'demo_sample' | 'gemini_vision';
    samplePairIds: string[];
  }) =>
    request<{ batch: BatchJob }>(
      '/api/batches',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      () => demoFallback.createBatch(payload)
    ),
  batchAction: (id: string, action: 'pause' | 'resume' | 'retry_failed') =>
    request<{ batch: BatchJob }>(
      `/api/batches/${id}/action`,
      {
        method: 'POST',
        body: JSON.stringify({ action }),
      },
      () => demoFallback.batchAction(id, action)
    ),

  downloadReport: async (id: string, format: 'json' | 'csv' | 'geojson') => {
    if (staticDemoMode) {
      demoFallback.downloadReport(id, format);
      return;
    }
    let res: Response;
    try {
      res = await fetch(apiUrl(`/api/reports/${id}?format=${format}`));
    } catch {
      enableStaticDemoMode();
      demoFallback.downloadReport(id, format);
      return;
    }
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('text/html') || (await isMissingBackendResponse(res))) {
      enableStaticDemoMode();
      demoFallback.downloadReport(id, format);
      return;
    }
    if (!res.ok) {
      let msg = 'Failed to export report.';
      try {
        const d = (await res.json()) as { error?: string };
        if (d.error) msg = d.error;
      } catch {
        // ignore
      }
      throw new ApiError(msg, res.status);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sitescan-${id}.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  getSettings: () =>
    request<{ settings: SystemSettings }>('/api/settings', {}, () => demoFallback.getSettings()),
  updateSettings: (payload: Partial<SystemSettings>) =>
    request<{ settings: SystemSettings }>(
      '/api/settings',
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      () => demoFallback.updateSettings(payload)
    ),
};
