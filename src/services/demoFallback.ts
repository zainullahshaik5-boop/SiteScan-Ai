import type {
  ActivityEvent,
  Assessment,
  BatchJob,
  BuildingPolygon,
  DisasterType,
  HealthStatus,
  ModelMetricsPayload,
  PriorityWeights,
  PriorityZone,
  SystemSettings,
  UserPublic,
} from '../types/domain';
import { GROUND_VERIFICATION_DISCLAIMER } from '../types/domain';
import {
  SAMPLE_IMAGE_PAIRS,
  computePriorityZones,
  computeSummary,
} from '../data/samplePairs';

interface LocalUser extends UserPublic {
  credential: string;
}

interface StoredLocalAccount extends UserPublic {
  saltHex: string;
  hashHex: string;
}

const LOCAL_ACCOUNTS_KEY = 'sitescan_local_demo_accounts_v1';
const PBKDF2_ITERATIONS = 100_000;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(Math.floor(hex.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function derivePasswordHash(password: string, saltHex: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const saltBytes = hexToBytes(saltHex);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

function loadStoredLocalAccounts(): StoredLocalAccount[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as StoredLocalAccount[]) : [];
  } catch {
    return [];
  }
}

function saveStoredLocalAccounts(accounts: StoredLocalAccount[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // ignore quota/storage errors
  }
}

const nowIso = () => new Date().toISOString();
const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();

const sampleA = SAMPLE_IMAGE_PAIRS[0];
const sampleB = SAMPLE_IMAGE_PAIRS[1];

const localUsers: LocalUser[] = [
  {
    id: 'usr-admin-demo',
    name: 'Elena Vance',
    email: 'admin@sitescan.demo',
    role: 'admin',
    organization: 'SiteScan-AI Operations (Demo Mode)',
    createdAt: hoursAgo(240),
    credential: 'AdminDemo!2026',
  },
  {
    id: 'usr-coord-demo',
    name: 'Marcus Chen',
    email: 'coordinator@sitescan.demo',
    role: 'coordinator',
    organization: 'Field Response Coordination (Demo Mode)',
    createdAt: hoursAgo(192),
    credential: 'CoordDemo!2026',
  },
];

let localAssessments: Assessment[] = [
  {
    id: 'asm-demo-coastal-01',
    title: 'Coastal Residential Block — Storm Surge Demo',
    sectorName: sampleA.sectorLabel,
    disasterType: 'flood',
    preImageUrl: sampleA.preImageUrl,
    postImageUrl: sampleA.postImageUrl,
    imageWidth: sampleA.width,
    imageHeight: sampleA.height,
    georeferenced: false,
    analysisMode: 'demo_sample',
    isDemoData: true,
    confidenceThreshold: 0.65,
    status: 'needs_review',
    createdBy: 'usr-coord-demo',
    createdByName: 'Marcus Chen',
    createdAt: hoursAgo(18),
    updatedAt: hoursAgo(18),
    notes: 'Baseline synthetic storm/flood comparison illustrating Demo Mode polygon inspection.',
    polygons: sampleA.polygons.map((p) => ({ ...p })),
    summary: computeSummary(sampleA.polygons),
  },
  {
    id: 'asm-demo-industrial-02',
    title: 'Logistics & Harbor District — Seismic Demo',
    sectorName: sampleB.sectorLabel,
    disasterType: 'earthquake',
    preImageUrl: sampleB.preImageUrl,
    postImageUrl: sampleB.postImageUrl,
    imageWidth: sampleB.width,
    imageHeight: sampleB.height,
    georeferenced: false,
    analysisMode: 'demo_sample',
    isDemoData: true,
    confidenceThreshold: 0.65,
    status: 'completed',
    createdBy: 'usr-admin-demo',
    createdByName: 'Elena Vance',
    createdAt: hoursAgo(42),
    updatedAt: hoursAgo(39),
    notes: 'Synthetic warehouse district seismic damage pair demonstrating priority zone ranking.',
    polygons: sampleB.polygons.map((p) => ({ ...p })),
    summary: computeSummary(sampleB.polygons),
  },
];

let localBatches: BatchJob[] = [
  {
    id: 'bat-demo-01',
    name: 'Demo Evaluation Pair Batch',
    mode: 'demo_sample',
    status: 'completed',
    totalItems: 2,
    completedItems: 2,
    failedItems: 0,
    createdBy: 'usr-admin-demo',
    createdAt: hoursAgo(40),
    updatedAt: hoursAgo(39),
    items: [
      {
        id: 'bi-1',
        title: sampleA.title,
        samplePairId: sampleA.id,
        disasterType: sampleA.disasterType,
        status: 'completed',
        assessmentId: 'asm-demo-coastal-01',
        processedAt: hoursAgo(40),
      },
      {
        id: 'bi-2',
        title: sampleB.title,
        samplePairId: sampleB.id,
        disasterType: sampleB.disasterType,
        status: 'completed',
        assessmentId: 'asm-demo-industrial-02',
        processedAt: hoursAgo(39),
      },
    ],
  },
];

let localActivity: ActivityEvent[] = [
  {
    id: 'act-1',
    action: 'Demo assessment loaded',
    detail: 'Coastal Residential Block — Storm Surge Demo initialized with 18 pixel-coordinate regions.',
    actorName: 'Marcus Chen',
    category: 'assessment',
    createdAt: hoursAgo(18),
  },
  {
    id: 'act-2',
    action: 'Batch run completed',
    detail: 'Demo Evaluation Pair Batch processed 2 sample image pairs (Demo Mode).',
    actorName: 'Elena Vance',
    category: 'batch',
    createdAt: hoursAgo(39),
  },
];

let localSettings: SystemSettings = {
  allowRegistration: true,
  defaultConfidenceThreshold: 0.65,
  priorityWeights: {
    destroyed: 4,
    majorDamage: 2.5,
    minorDamage: 1,
    densityFactor: 1.5,
  },
  organizationName: 'SiteScan-AI Humanitarian Coordination Hub (Demo Mode)',
};

let activeLocalUser: LocalUser | null = null;

function stripUser(u: LocalUser): UserPublic {
  const { credential: _c, ...pub } = u;
  return pub;
}

function logLocal(action: string, detail: string, category: ActivityEvent['category']) {
  localActivity.unshift({
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    action,
    detail,
    actorName: activeLocalUser?.name ?? 'Demo User',
    category,
    createdAt: nowIso(),
  });
  if (localActivity.length > 40) localActivity = localActivity.slice(0, 40);
}

export const demoFallback = {
  setExternalUser: (user: UserPublic | null) => {
    activeLocalUser = user ? { ...user, credential: '' } : null;
  },

  health: (): HealthStatus => ({
    status: 'ok',
    timestamp: nowIso(),
    persistence: 'file_store_ready',
    aiModelStatus: {
      siameseResNetLoaded: false,
      demoModeActive: true,
      geminiVisionConfigured: false,
    },
    stats: {
      assessments: localAssessments.length,
      batches: localBatches.length,
      users: localUsers.length,
    },
  }),

  authConfig: () => ({ allowRegistration: localSettings.allowRegistration }),

  login: async (email: string, password: string) => {
    const normalized = email.trim().toLowerCase();
    const builtIn = localUsers.find((u) => u.email.toLowerCase() === normalized);
    if (builtIn) {
      if (builtIn.credential !== password) {
        throw new Error('Invalid email or password.');
      }
      activeLocalUser = builtIn;
      logLocal('Signed in (Demo Mode)', `${builtIn.name} entered browser-local demo session.`, 'auth');
      return {
        token: `local-demo-${builtIn.id}`,
        expiresAt: Date.now() + 12 * 3600_000,
        user: stripUser(builtIn),
      };
    }

    const saved = loadStoredLocalAccounts().find((u) => u.email.toLowerCase() === normalized);
    if (!saved) {
      throw new Error('Invalid email or password.');
    }
    const candidateHash = await derivePasswordHash(password, saved.saltHex);
    if (!constantTimeEqualHex(candidateHash, saved.hashHex)) {
      throw new Error('Invalid email or password.');
    }
    const pub: UserPublic = {
      id: saved.id,
      name: saved.name,
      email: saved.email,
      role: 'coordinator',
      organization: saved.organization,
      createdAt: saved.createdAt,
    };
    activeLocalUser = { ...pub, credential: '' };
    logLocal('Signed in (Browser Demo Mode)', `${pub.name} authenticated from local browser storage.`, 'auth');
    return {
      token: `local-demo-${pub.id}`,
      expiresAt: Date.now() + 12 * 3600_000,
      user: pub,
    };
  },

  register: async (payload: { name: string; email: string; password: string; organization?: string }) => {
    if (!localSettings.allowRegistration) {
      throw new Error('Self-registration is currently disabled by an administrator.');
    }
    const normalized = payload.email.trim().toLowerCase();
    const stored = loadStoredLocalAccounts();
    if (
      localUsers.some((u) => u.email.toLowerCase() === normalized) ||
      stored.some((u) => u.email.toLowerCase() === normalized)
    ) {
      throw new Error('An account with this email already exists.');
    }
    const salt = new Uint8Array(16);
    crypto.getRandomValues(salt);
    const saltHex = bytesToHex(salt);
    const hashHex = await derivePasswordHash(payload.password, saltHex);

    const record: StoredLocalAccount = {
      id: `usr-demo-${Date.now()}`,
      name: payload.name.trim(),
      email: normalized,
      role: 'coordinator',
      organization: payload.organization?.trim() || 'Partner Response Unit (Local Demo)',
      createdAt: nowIso(),
      saltHex,
      hashHex,
    };
    stored.push(record);
    saveStoredLocalAccounts(stored);

    const pub: UserPublic = {
      id: record.id,
      name: record.name,
      email: record.email,
      role: 'coordinator',
      organization: record.organization,
      createdAt: record.createdAt,
    };
    activeLocalUser = { ...pub, credential: '' };
    logLocal('Account created (Browser Demo Mode)', `Local coordinator profile saved for ${normalized}.`, 'auth');
    return {
      token: `local-demo-${pub.id}`,
      expiresAt: Date.now() + 12 * 3600_000,
      user: pub,
    };
  },

  logout: () => {
    activeLocalUser = null;
    return { ok: true };
  },

  me: () => {
    if (!activeLocalUser) throw new Error('Authentication required.');
    return { user: stripUser(activeLocalUser) };
  },

  getSamples: () => ({ samples: SAMPLE_IMAGE_PAIRS }),
  getActivity: () => ({ activity: localActivity.slice(0, 25) }),

  getAssessments: (params?: { q?: string; disaster?: string }) => {
    let items = [...localAssessments];
    const q = params?.q?.trim().toLowerCase() || '';
    if (q) {
      items = items.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.sectorName.toLowerCase().includes(q) ||
          a.notes.toLowerCase().includes(q)
      );
    }
    if (params?.disaster && params.disaster !== 'all') {
      items = items.filter((a) => a.disasterType === params.disaster);
    }
    return { assessments: items, total: items.length };
  },

  getAssessment: (id: string) => {
    const found = localAssessments.find((a) => a.id === id);
    if (!found) throw new Error('Assessment not found.');
    return { assessment: found };
  },

  deleteAssessment: (id: string) => {
    const idx = localAssessments.findIndex((a) => a.id === id);
    if (idx === -1) throw new Error('Assessment not found.');
    const target = localAssessments[idx];
    localAssessments.splice(idx, 1);
    logLocal('Assessment deleted', `${target.title} removed in Demo Mode.`, 'assessment');
    return { ok: true };
  },

  updateBuildingStatus: (
    assessmentId: string,
    buildingId: string,
    verificationStatus: BuildingPolygon['verificationStatus']
  ) => {
    const assessment = localAssessments.find((a) => a.id === assessmentId);
    if (!assessment) throw new Error('Assessment not found.');
    const poly = assessment.polygons.find((p) => p.id === buildingId);
    if (!poly) throw new Error('Building region not found.');
    poly.verificationStatus = verificationStatus;
    assessment.updatedAt = nowIso();
    return { assessment: { ...assessment }, building: { ...poly } };
  },

  runPrediction: (payload: {
    title: string;
    sectorName?: string;
    disasterType: DisasterType;
    mode: 'demo_sample' | 'gemini_vision';
    samplePairId?: string;
    preImageUrl: string;
    postImageUrl: string;
    confidenceThreshold: number;
    notes?: string;
  }) => {
    if (payload.mode === 'gemini_vision') {
      throw new Error(
        'Gemini Vision requires the live backend server with GEMINI_API_KEY configured. Select Demo Sample Mode on this static preview.'
      );
    }
    const sample =
      SAMPLE_IMAGE_PAIRS.find((s) => s.id === payload.samplePairId) ??
      SAMPLE_IMAGE_PAIRS.find((s) => s.disasterType === payload.disasterType) ??
      SAMPLE_IMAGE_PAIRS[0];
    const polygons = sample.polygons.map((p, idx) => ({
      ...p,
      id: `dm-${Date.now()}-${idx + 1}`,
    }));
    const assessment: Assessment = {
      id: `asm-demo-${Date.now().toString(36)}`,
      title: payload.title.trim(),
      sectorName: payload.sectorName?.trim() || sample.sectorLabel,
      disasterType: payload.disasterType,
      preImageUrl: payload.preImageUrl,
      postImageUrl: payload.postImageUrl,
      imageWidth: 1200,
      imageHeight: 900,
      georeferenced: false,
      analysisMode: 'demo_sample',
      isDemoData: true,
      confidenceThreshold: payload.confidenceThreshold,
      status: 'needs_review',
      createdBy: activeLocalUser?.id ?? 'usr-coord-demo',
      createdByName: activeLocalUser?.name ?? 'Demo User',
      createdAt: nowIso(),
      updatedAt: nowIso(),
      notes:
        payload.notes?.trim() ||
        'Created in Static Browser Demo Mode using synthetic pixel-coordinate annotations.',
      polygons,
      summary: computeSummary(polygons),
    };
    localAssessments.unshift(assessment);
    logLocal('Demo analysis run', `${assessment.title} saved in local browser session.`, 'assessment');
    return { assessment, disclaimer: GROUND_VERIFICATION_DISCLAIMER };
  },

  getModelMetrics: (): ModelMetricsPayload => {
    const observedClassCounts = {
      no_damage: 0,
      minor_damage: 0,
      major_damage: 0,
      destroyed: 0,
    };
    const observedDisasterCounts = {
      flood: 0,
      storm: 0,
      earthquake: 0,
      wildfire: 0,
      other: 0,
    };
    let totalBuildings = 0;
    let reviewedBuildings = 0;
    let flaggedBuildings = 0;
    let confSum = 0;
    let geminiVisionRuns = 0;
    let demoRuns = 0;

    for (const a of localAssessments) {
      if (a.analysisMode === 'gemini_vision') geminiVisionRuns += 1;
      else demoRuns += 1;
      observedDisasterCounts[a.disasterType] = (observedDisasterCounts[a.disasterType] ?? 0) + 1;
      for (const p of a.polygons) {
        totalBuildings += 1;
        confSum += p.confidence;
        observedClassCounts[p.damageClass] = (observedClassCounts[p.damageClass] ?? 0) + 1;
        if (p.verificationStatus === 'reviewed') reviewedBuildings += 1;
        if (p.verificationStatus === 'flagged_for_ground_check') flaggedBuildings += 1;
      }
    }

    return {
      architecture: 'Siamese ResNet34 U-Net (Target Architecture)',
      dataset: 'xBD / xView2 Building Damage Assessment Benchmark',
      pytorchWeightsLoaded: false,
      evaluationStatus: 'Not Yet Evaluated',
      demoModeActive: true,
      geminiVisionConfigured: false,
      classes: ['no_damage', 'minor_damage', 'major_damage', 'destroyed'],
      metrics: {
        accuracy: null,
        precision: null,
        recall: null,
        f1Score: null,
        meanIoU: null,
      },
      perClassMetrics: [
        { damageClass: 'no_damage', label: 'No Damage', precision: null, recall: null, f1Score: null, support: null },
        { damageClass: 'minor_damage', label: 'Minor Damage', precision: null, recall: null, f1Score: null, support: null },
        { damageClass: 'major_damage', label: 'Major Damage', precision: null, recall: null, f1Score: null, support: null },
        { damageClass: 'destroyed', label: 'Destroyed', precision: null, recall: null, f1Score: null, support: null },
      ],
      disasterCategoryEvaluation: [
        { disasterType: 'flood', label: 'Flood', status: 'Not Yet Evaluated', f1Score: null, sampleCount: null },
        { disasterType: 'storm', label: 'Wind / Storm', status: 'Not Yet Evaluated', f1Score: null, sampleCount: null },
        { disasterType: 'earthquake', label: 'Earthquake', status: 'Not Yet Evaluated', f1Score: null, sampleCount: null },
        { disasterType: 'wildfire', label: 'Wildfire', status: 'Not Yet Evaluated', f1Score: null, sampleCount: null },
      ],
      workspaceStats: {
        totalAssessments: localAssessments.length,
        geminiVisionRuns,
        demoRuns,
        totalBuildings,
        reviewedBuildings,
        flaggedBuildings,
        meanConfidence: totalBuildings > 0 ? Number((confSum / totalBuildings).toFixed(3)) : null,
        observedClassCounts,
        observedDisasterCounts,
      },
      notes: [
        'This static host (e.g. Netlify without a connected backend URL) cannot hold server-side Gemini keys. Connect VITE_API_BASE_URL to your live backend server with GEMINI_API_KEY configured to enable Gemini Vision.',
        'No trained PyTorch Siamese ResNet34 U-Net checkpoint is loaded. Held-out benchmark metrics remain intentionally withheld.',
        'Observed workspace counts above reflect your local assessments only and are not benchmark accuracy scores.',
      ],
    };
  },

  getPriorityZones: (): {
    zones: PriorityZone[];
    weights: PriorityWeights;
    formulaDescription: string;
  } => ({
    zones: computePriorityZones(localAssessments, localSettings.priorityWeights),
    weights: localSettings.priorityWeights,
    formulaDescription:
      'Severity Score = min(100, ((Destroyed × W_d + Major × W_m + Minor × W_n) / Total) × 18 + log10(Total + 1) × W_density × 10)',
  }),

  getBatches: () => ({ batches: localBatches }),

  getBatch: (id: string) => {
    const batch = localBatches.find((b) => b.id === id);
    if (!batch) throw new Error('Batch job not found.');
    return { batch };
  },

  createBatch: (payload: { name: string; mode: 'demo_sample' | 'gemini_vision'; samplePairIds: string[] }) => {
    const items = payload.samplePairIds.map((samplePairId, idx) => {
      const sample = SAMPLE_IMAGE_PAIRS.find((s) => s.id === samplePairId);
      const createdId = `asm-bt-${Date.now()}-${idx}`;
      if (sample && payload.mode === 'demo_sample') {
        const polygons = sample.polygons.map((p, i) => ({ ...p, id: `b-${idx}-${i}` }));
        localAssessments.unshift({
          id: createdId,
          title: `${payload.name} — ${sample.title.split('—')[0].trim()}`,
          sectorName: sample.sectorLabel,
          disasterType: sample.disasterType,
          preImageUrl: sample.preImageUrl,
          postImageUrl: sample.postImageUrl,
          imageWidth: sample.width,
          imageHeight: sample.height,
          georeferenced: false,
          analysisMode: 'demo_sample',
          isDemoData: true,
          confidenceThreshold: localSettings.defaultConfidenceThreshold,
          status: 'needs_review',
          createdBy: activeLocalUser?.id ?? 'usr-coord-demo',
          createdByName: 'Batch Queue (Demo)',
          createdAt: nowIso(),
          updatedAt: nowIso(),
          notes: 'Processed in Browser Demo Mode.',
          polygons,
          summary: computeSummary(polygons),
        });
      }
      return {
        id: `bi-${Date.now()}-${idx}`,
        title: sample?.title ?? samplePairId,
        samplePairId,
        disasterType: (sample?.disasterType ?? 'other') as DisasterType,
        status: payload.mode === 'demo_sample' && sample ? ('completed' as const) : ('failed' as const),
        assessmentId: payload.mode === 'demo_sample' && sample ? createdId : undefined,
        errorMessage:
          payload.mode === 'gemini_vision'
            ? 'Gemini Vision requires the live backend server.'
            : undefined,
        processedAt: nowIso(),
      };
    });

    const completedItems = items.filter((i) => i.status === 'completed').length;
    const failedItems = items.filter((i) => i.status === 'failed').length;
    const batch: BatchJob = {
      id: `bat-${Date.now()}`,
      name: payload.name.trim(),
      mode: payload.mode,
      status: failedItems > 0 ? 'completed_with_errors' : 'completed',
      totalItems: items.length,
      completedItems,
      failedItems,
      createdBy: activeLocalUser?.id ?? 'usr-coord-demo',
      createdAt: nowIso(),
      updatedAt: nowIso(),
      items,
    };
    localBatches.unshift(batch);
    return { batch };
  },

  batchAction: (id: string, _action: 'pause' | 'resume' | 'retry_failed') => {
    const batch = localBatches.find((b) => b.id === id);
    if (!batch) throw new Error('Batch job not found.');
    return { batch };
  },

  downloadReport: (id: string, format: 'json' | 'csv' | 'geojson') => {
    const assessment = localAssessments.find((a) => a.id === id);
    if (!assessment) throw new Error('Assessment not found.');
    let content = '';
    let mime = 'application/json';
    if (format === 'csv') {
      mime = 'text/csv;charset=utf-8';
      const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
      content = [
        'building_id,label,zone_name,damage_class,confidence,footprint_area_px,verification_status,notes',
        ...assessment.polygons.map((p) =>
          [p.id, p.label, p.zoneName, p.damageClass, p.confidence, p.footprintAreaPx, p.verificationStatus, p.estimatedImpactNote]
            .map(esc)
            .join(',')
        ),
      ].join('\n');
    } else if (format === 'geojson') {
      mime = 'application/geo+json;charset=utf-8';
      content = JSON.stringify(
        {
          type: 'FeatureCollection',
          properties: {
            assessmentId: assessment.id,
            title: assessment.title,
            coordinateSpace: 'normalized_image_pixels_0_1000',
            georeferenced: false,
            isDemoData: true,
            disclaimer: GROUND_VERIFICATION_DISCLAIMER,
          },
          features: assessment.polygons.map((p) => ({
            type: 'Feature',
            geometry: { type: 'Polygon', coordinates: [[...p.points, p.points[0]]] },
            properties: {
              id: p.id,
              label: p.label,
              zoneName: p.zoneName,
              damageClass: p.damageClass,
              confidence: p.confidence,
              footprintAreaPx: p.footprintAreaPx,
              verificationStatus: p.verificationStatus,
              estimatedImpactNote: p.estimatedImpactNote,
            },
          })),
        },
        null,
        2
      );
    } else {
      content = JSON.stringify(
        {
          generatedAt: nowIso(),
          disclaimer: GROUND_VERIFICATION_DISCLAIMER,
          methodology: {
            coordinateSpace: 'normalized_image_pixels_0_1000',
            analysisMode: assessment.analysisMode,
            isDemoData: true,
            pytorchWeightsLoaded: false,
            priorityWeights: localSettings.priorityWeights,
          },
          assessment,
          priorityZones: computePriorityZones([assessment], localSettings.priorityWeights),
        },
        null,
        2
      );
    }
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sitescan-${assessment.id}.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  getSettings: () => ({ settings: { ...localSettings } }),
  updateSettings: (payload: Partial<SystemSettings>) => {
    localSettings = {
      ...localSettings,
      ...payload,
      priorityWeights: payload.priorityWeights
        ? { ...payload.priorityWeights }
        : localSettings.priorityWeights,
    };
    return { settings: { ...localSettings } };
  },
};
