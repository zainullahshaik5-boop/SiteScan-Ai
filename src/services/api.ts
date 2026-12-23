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
  UserPublic,
} from '../types/domain';
import { demoFallback } from './demoFallback';

let inMemoryToken: string | null = null;
let onUnauthorizedHandler: (() => void) | null = null;
let staticDemoMode = false;
let firebaseSessionActive = false;
const staticDemoListeners = new Set<(active: boolean) => void>();

function enableStaticDemoMode(): void {
  if (!staticDemoMode) {
    staticDemoMode = true;
    staticDemoListeners.forEach((fn) => fn(true));
  }
}

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function setFirebaseSessionActive(active: boolean): void {
  firebaseSessionActive = active;
}

export function isFirebaseSessionActive(): boolean {
  return firebaseSessionActive;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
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

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorizedHandler = handler;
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

function fallbackErrorStatus(path: string): number {
  if (path.startsWith('/api/auth/login') || path.startsWith('/api/auth/me')) return 401;
  return 400;
}

async function isMissingBackendResponse(res: Response): Promise<boolean> {
  if (res.status !== 404 && res.status !== 405) return false;
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (!ct.includes('application/json')) return true;
  // Also recognize Vite/Vercel generic JSON 404 that lacks our Express API shape
  try {
    const clone = res.clone();
    const data = (await clone.json()) as { error?: unknown };
    return typeof data?.error !== 'string';
  } catch {
    return true;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  fallback?: () => T | Promise<T>
): Promise<T> {
  const isAuthEndpoint = path.startsWith('/api/auth/');

  // Never short-circuit real auth login/register into local storage; always hit the backend first.
  if (!isAuthEndpoint && (staticDemoMode || firebaseSessionActive) && fallback) {
    try {
      return await fallback();
    } catch (err) {
      throw new ApiError(
        err instanceof Error ? err.message : 'Workspace action failed.',
        fallbackErrorStatus(path)
      );
    }
  }

  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  let res: Response;
  try {
    res = await fetch(apiUrl(path), { ...options, headers });
  } catch {
    if (fallback) {
      enableStaticDemoMode();
      try {
        return await fallback();
      } catch (err) {
        throw new ApiError(
          err instanceof Error ? err.message : 'Unable to reach API.',
          fallbackErrorStatus(path)
        );
      }
    }
    throw new ApiError('Unable to reach server API.', 503);
  }

  if (fallback && (await isMissingBackendResponse(res))) {
    enableStaticDemoMode();
    try {
      return await fallback();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      const status =
        path.startsWith('/api/auth/register') && msg.toLowerCase().includes('exists')
          ? 409
          : fallbackErrorStatus(path);
      throw new ApiError(msg, status);
    }
  }

  if (
    res.status === 401 &&
    !path.startsWith('/api/auth/login') &&
    !path.startsWith('/api/auth/register')
  ) {
    inMemoryToken = null;
    if (onUnauthorizedHandler) onUnauthorizedHandler();
  }

  if (!res.ok) {
    let errorMsg = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data?.error) errorMsg = data.error;
    } catch {
      // Keep clear status-specific fallback
      if (res.status === 404) {
        errorMsg = 'Backend authentication endpoint was not found (404). Verify the API server is running.';
      }
    }
    throw new ApiError(errorMsg, res.status);
  }

  if (staticDemoMode && !isAuthEndpoint) {
    // non-auth already returned fallback above when staticDemoMode is true
  } else if (staticDemoMode && res.ok) {
    staticDemoMode = false;
    staticDemoListeners.forEach((fn) => fn(false));
  }

  return (await res.json()) as T;
}

export const api = {
  health: () => request<HealthStatus>('/api/health', {}, () => demoFallback.health()),
  authConfig: () =>
    request<{ allowRegistration: boolean }>('/api/auth/config', {}, () => demoFallback.authConfig()),
  login: (email: string, password: string) =>
    request<{ token: string; expiresAt: number; user: UserPublic }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      },
      () => demoFallback.login(email, password)
    ),
  register: (payload: { name: string; email: string; password: string; organization?: string }) =>
    request<{ token: string; expiresAt: number; user: UserPublic }>(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      () => demoFallback.register(payload)
    ),
  logout: () =>
    request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }, () => demoFallback.logout()),
  me: () => request<{ user: UserPublic }>('/api/auth/me', {}, () => demoFallback.me()),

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
    if (staticDemoMode || firebaseSessionActive) {
      demoFallback.downloadReport(id, format);
      return;
    }
    const headers = new Headers();
    if (inMemoryToken) {
      headers.set('Authorization', `Bearer ${inMemoryToken}`);
    }
    let res: Response;
    try {
      res = await fetch(apiUrl(`/api/reports/${id}?format=${format}`), { headers });
    } catch {
      enableStaticDemoMode();
      demoFallback.downloadReport(id, format);
      return;
    }
    if (await isMissingBackendResponse(res)) {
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
