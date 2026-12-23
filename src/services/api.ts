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

let inMemoryToken: string | null = null;
let onUnauthorizedHandler: (() => void) | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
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

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(path, { ...options, headers });

  if (res.status === 401 && !path.startsWith('/api/auth/login') && !path.startsWith('/api/auth/register')) {
    inMemoryToken = null;
    if (onUnauthorizedHandler) onUnauthorizedHandler();
  }

  if (!res.ok) {
    let errorMsg = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data?.error) errorMsg = data.error;
    } catch {
      // Keep fallback message
    }
    throw new ApiError(errorMsg, res.status);
  }

  return (await res.json()) as T;
}

export const api = {
  health: () => request<HealthStatus>('/api/health'),
  authConfig: () => request<{ allowRegistration: boolean }>('/api/auth/config'),
  login: (email: string, password: string) =>
    request<{ token: string; expiresAt: number; user: UserPublic }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (payload: { name: string; email: string; password: string; organization?: string }) =>
    request<{ token: string; expiresAt: number; user: UserPublic }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  me: () => request<{ user: UserPublic }>('/api/auth/me'),

  getSamples: () => request<{ samples: SampleImagePair[] }>('/api/images/samples'),
  getActivity: () => request<{ activity: ActivityEvent[] }>('/api/activity'),

  getAssessments: (params?: { q?: string; disaster?: string }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.disaster && params.disaster !== 'all') qs.set('disaster', params.disaster);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ assessments: Assessment[]; total: number }>(`/api/assessments${suffix}`);
  },
  getAssessment: (id: string) => request<{ assessment: Assessment }>(`/api/assessments/${id}`),
  deleteAssessment: (id: string) =>
    request<{ ok: boolean }>(`/api/assessments/${id}`, { method: 'DELETE' }),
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
      }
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
    request<{ assessment: Assessment; disclaimer: string }>('/api/predictions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getModelMetrics: () => request<ModelMetricsPayload>('/api/model/metrics'),

  getPriorityZones: () =>
    request<{
      zones: PriorityZone[];
      weights: PriorityWeights;
      formulaDescription: string;
    }>('/api/priority-zones'),

  getBatches: () => request<{ batches: BatchJob[] }>('/api/batches'),
  getBatch: (id: string) => request<{ batch: BatchJob }>(`/api/batches/${id}`),
  createBatch: (payload: {
    name: string;
    mode: 'demo_sample' | 'gemini_vision';
    samplePairIds: string[];
  }) =>
    request<{ batch: BatchJob }>('/api/batches', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  batchAction: (id: string, action: 'pause' | 'resume' | 'retry_failed') =>
    request<{ batch: BatchJob }>(`/api/batches/${id}/action`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),

  downloadReport: async (id: string, format: 'json' | 'csv' | 'geojson') => {
    const headers = new Headers();
    if (inMemoryToken) {
      headers.set('Authorization', `Bearer ${inMemoryToken}`);
    }
    const res = await fetch(`/api/reports/${id}?format=${format}`, { headers });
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

  getSettings: () => request<{ settings: SystemSettings }>('/api/settings'),
  updateSettings: (payload: Partial<SystemSettings>) =>
    request<{ settings: SystemSettings }>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};
