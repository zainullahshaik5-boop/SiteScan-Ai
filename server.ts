import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import {
  appendActivity,
  computePriorityZones,
  computeSummary,
  createUser,
  findUserByEmail,
  loadDb,
  SAMPLE_IMAGE_PAIRS,
  saveDb,
  toPublicUser,
} from './server/db.ts';
import {
  requireAuth,
  requireRole,
  revokeAuthToken,
  signAuthToken,
  verifyPassword,
  type AuthedRequest,
} from './server/auth.ts';
import { analyzePairWithGemini, isGeminiConfigured } from './server/gemini.ts';
import type {
  Assessment,
  BatchItem,
  BatchJob,
  BuildingPolygon,
  DisasterType,
  ModelMetricsPayload,
} from './src/types/domain.ts';
import { GROUND_VERIFICATION_DISCLAIMER } from './src/types/domain.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT ?? 3000);
const MAX_UPLOAD_CHARS = 12 * 1024 * 1024; // ~9MB binary image as base64 data URL

function isValidImageRef(url: string): boolean {
  if (url.startsWith('/src/assets/images/')) {
    return !url.includes('..') && /\.(jpg|jpeg|png|webp)$/i.test(url);
  }
  if (url.startsWith('data:image/')) {
    return (
      url.length <= MAX_UPLOAD_CHARS &&
      /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(url)
    );
  }
  return false;
}

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
  organization: z.string().trim().max(120).optional(),
});

const predictSchema = z.object({
  title: z.string().min(2).max(140),
  sectorName: z.string().max(140).optional(),
  disasterType: z.enum(['flood', 'storm', 'earthquake', 'wildfire', 'other']),
  mode: z.enum(['demo_sample', 'gemini_vision']).default('demo_sample'),
  samplePairId: z.string().optional(),
  preImageUrl: z.string().min(1),
  postImageUrl: z.string().min(1),
  confidenceThreshold: z.number().min(0.3).max(0.95).default(0.65),
  notes: z.string().max(600).optional(),
  imageWidth: z.number().int().min(100).max(10000).optional(),
  imageHeight: z.number().int().min(100).max(10000).optional(),
});

const createBatchSchema = z.object({
  name: z.string().min(2).max(120),
  mode: z.enum(['demo_sample', 'gemini_vision']).default('demo_sample'),
  samplePairIds: z.array(z.string()).min(1).max(12),
});

const updateSettingsSchema = z.object({
  allowRegistration: z.boolean().optional(),
  defaultConfidenceThreshold: z.number().min(0.3).max(0.95).optional(),
  organizationName: z.string().min(2).max(120).optional(),
  priorityWeights: z
    .object({
      destroyed: z.number().min(0.5).max(10),
      majorDamage: z.number().min(0.5).max(10),
      minorDamage: z.number().min(0.1).max(5),
      densityFactor: z.number().min(0).max(5),
    })
    .optional(),
});

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16mb' }));

  // Optional strict CORS for split frontend/backend deployments (never wildcard on auth routes)
  const allowedOrigin = process.env.ALLOWED_ORIGIN?.trim();
  if (allowedOrigin) {
    const origins = allowedOrigin
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean);
    app.use('/api', (req, res, next) => {
      const origin = req.headers.origin;
      if (origin && origins.includes(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
      }
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
      next();
    });
  }

  // Ensure DB initializes cleanly
  loadDb();

  app.get('/healthz', (_req, res) => {
    res.status(200).send('ok');
  });

  // --- Public health endpoint ---
  app.get('/api/health', (_req, res) => {
    const db = loadDb();
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      persistence: 'file_store_ready',
      aiModelStatus: {
        siameseResNetLoaded: false,
        demoModeActive: true,
        geminiVisionConfigured: isGeminiConfigured(),
      },
      stats: {
        assessments: db.assessments.length,
        batches: db.batches.length,
        users: db.users.length,
      },
    });
  });

  // --- Public auth config (tells login page if registration is allowed) ---
  app.get('/api/auth/config', (_req, res) => {
    const db = loadDb();
    res.json({ allowRegistration: db.settings.allowRegistration });
  });

  // --- Authentication ---
  app.post('/api/auth/login', (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a valid email address and password.' });
      return;
    }

    const db = loadDb();
    const user = findUserByEmail(db, parsed.data.email);
    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const { token, expiresAt } = signAuthToken(user.id, user.email, user.role);
    appendActivity(db, {
      action: 'Signed in',
      detail: `${user.name} (${user.role}) authenticated to the workspace.`,
      actorName: user.name,
      category: 'auth',
    });
    saveDb(db);

    res.json({ token, expiresAt, user: toPublicUser(user) });
  });

  app.post('/api/auth/register', (req, res) => {
    const db = loadDb();
    if (!db.settings.allowRegistration) {
      res.status(403).json({ error: 'Self-registration is currently disabled by an administrator.' });
      return;
    }

    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Provide a name, valid email, and a password of at least 8 characters.',
      });
      return;
    }

    if (findUserByEmail(db, parsed.data.email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const newUser = createUser(db, {
      name: parsed.data.name,
      email: parsed.data.email,
      password: parsed.data.password,
      organization: parsed.data.organization,
      role: 'coordinator',
    });

    const { token, expiresAt } = signAuthToken(newUser.id, newUser.email, newUser.role);
    appendActivity(db, {
      action: 'Account registered',
      detail: `New coordinator account created for ${newUser.email}.`,
      actorName: newUser.name,
      category: 'auth',
    });
    saveDb(db);

    res.status(201).json({ token, expiresAt, user: toPublicUser(newUser) });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    if (req.rawToken) {
      revokeAuthToken(req.rawToken);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const user = db.users.find((u) => u.id === req.auth?.sub);
    if (!user) {
      res.status(401).json({ error: 'Account no longer exists.' });
      return;
    }
    res.json({ user: toPublicUser(user) });
  });

  // --- Sample Imagery ---
  app.get('/api/images/samples', requireAuth, (_req, res) => {
    res.json({ samples: SAMPLE_IMAGE_PAIRS });
  });

  // --- Activity Timeline ---
  app.get('/api/activity', requireAuth, (_req, res) => {
    const db = loadDb();
    res.json({ activity: db.activity.slice(0, 25) });
  });

  // --- Assessments CRUD ---
  app.get('/api/assessments', requireAuth, (req, res) => {
    const db = loadDb();
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const disaster = typeof req.query.disaster === 'string' ? req.query.disaster : 'all';

    let items = [...db.assessments];
    if (q) {
      items = items.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.sectorName.toLowerCase().includes(q) ||
          a.notes.toLowerCase().includes(q)
      );
    }
    if (disaster !== 'all') {
      items = items.filter((a) => a.disasterType === disaster);
    }

    items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json({ assessments: items, total: items.length });
  });

  app.get('/api/assessments/:id', requireAuth, (req, res) => {
    const db = loadDb();
    const found = db.assessments.find((a) => a.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    res.json({ assessment: found });
  });

  app.post('/api/assessments', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const user = db.users.find((u) => u.id === req.auth?.sub);
    if (!user) {
      res.status(401).json({ error: 'User not found.' });
      return;
    }

    const parsed = predictSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid assessment payload.', details: parsed.error.flatten() });
      return;
    }

    if (!isValidImageRef(parsed.data.preImageUrl) || !isValidImageRef(parsed.data.postImageUrl)) {
      res.status(400).json({ error: 'Unsupported image format or size limit exceeded (max 9 MB).' });
      return;
    }

    const sample =
      SAMPLE_IMAGE_PAIRS.find((s) => s.id === parsed.data.samplePairId) ?? SAMPLE_IMAGE_PAIRS[0];
    const polygons: BuildingPolygon[] = sample.polygons.map((p) => ({
      ...p,
      id: `${p.id}-${crypto.randomUUID().slice(0, 4)}`,
    }));

    const now = new Date().toISOString();
    const assessment: Assessment = {
      id: `asm-${crypto.randomUUID().slice(0, 8)}`,
      title: parsed.data.title.trim(),
      sectorName: parsed.data.sectorName?.trim() || 'Pixel-Coordinate Sector',
      disasterType: parsed.data.disasterType,
      preImageUrl: parsed.data.preImageUrl,
      postImageUrl: parsed.data.postImageUrl,
      imageWidth: parsed.data.imageWidth ?? 1200,
      imageHeight: parsed.data.imageHeight ?? 900,
      georeferenced: false,
      analysisMode: 'demo_sample',
      isDemoData: true,
      confidenceThreshold: parsed.data.confidenceThreshold,
      status: 'needs_review',
      createdBy: user.id,
      createdByName: user.name,
      createdAt: now,
      updatedAt: now,
      notes: parsed.data.notes?.trim() || 'Created via manual assessment record (Demo Mode).',
      polygons,
      summary: computeSummary(polygons),
    };

    db.assessments.unshift(assessment);
    appendActivity(db, {
      action: 'Assessment created',
      detail: `${assessment.title} saved with ${polygons.length} preliminary regions.`,
      actorName: user.name,
      category: 'assessment',
    });
    saveDb(db);

    res.status(201).json({ assessment });
  });

  app.delete('/api/assessments/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const idx = db.assessments.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }

    const target = db.assessments[idx];
    if (req.auth?.role !== 'admin' && target.createdBy !== req.auth?.sub) {
      res.status(403).json({ error: 'You can only delete assessments you created.' });
      return;
    }

    db.assessments.splice(idx, 1);
    appendActivity(db, {
      action: 'Assessment deleted',
      detail: `${target.title} was removed from the workspace.`,
      actorName: req.auth?.email ?? 'User',
      category: 'assessment',
    });
    saveDb(db);
    res.json({ ok: true });
  });

  // Update individual building polygon review status
  app.patch('/api/assessments/:id/buildings/:buildingId', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const assessment = db.assessments.find((a) => a.id === req.params.id);
    if (!assessment) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }

    const poly = assessment.polygons.find((p) => p.id === req.params.buildingId);
    if (!poly) {
      res.status(404).json({ error: 'Building region not found.' });
      return;
    }

    const statusSchema = z.object({
      verificationStatus: z.enum(['preliminary', 'flagged_for_ground_check', 'reviewed']),
    });
    const parsed = statusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid verification status.' });
      return;
    }

    poly.verificationStatus = parsed.data.verificationStatus;
    assessment.updatedAt = new Date().toISOString();
    saveDb(db);

    res.json({ assessment, building: poly });
  });

  // --- Predictions (Demo Mode OR real server-side Gemini Vision) ---
  app.post('/api/predictions', requireAuth, async (req: AuthedRequest, res) => {
    const db = loadDb();
    const user = db.users.find((u) => u.id === req.auth?.sub);
    if (!user) {
      res.status(401).json({ error: 'Account not found.' });
      return;
    }

    const parsed = predictSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid prediction request.', details: parsed.error.flatten() });
      return;
    }

    const input = parsed.data;
    if (!isValidImageRef(input.preImageUrl) || !isValidImageRef(input.postImageUrl)) {
      res.status(400).json({ error: 'Invalid image format or file exceeds the 9 MB upload limit.' });
      return;
    }

    try {
      let polygons: BuildingPolygon[];
      let summaryNote: string;
      let isDemoData = true;
      let analysisMode: Assessment['analysisMode'] = 'demo_sample';

      if (input.mode === 'gemini_vision') {
        if (!isGeminiConfigured()) {
          res.status(503).json({
            error:
              'Gemini Vision API key is not configured on the server. Switch to Demo Mode or configure GEMINI_API_KEY in Settings > Secrets.',
          });
          return;
        }
        const aiResult = await analyzePairWithGemini({
          preImageUrl: input.preImageUrl,
          postImageUrl: input.postImageUrl,
          disasterType: input.disasterType,
          confidenceThreshold: input.confidenceThreshold,
        });
        polygons = aiResult.polygons;
        summaryNote = aiResult.summaryNote;
        isDemoData = false;
        analysisMode = 'gemini_vision';
      } else {
        const sample =
          SAMPLE_IMAGE_PAIRS.find((s) => s.id === input.samplePairId) ??
          SAMPLE_IMAGE_PAIRS.find((s) => s.disasterType === input.disasterType) ??
          SAMPLE_IMAGE_PAIRS[0];
        polygons = sample.polygons.map((p, idx) => ({
          ...p,
          id: `dm-${Date.now()}-${idx + 1}`,
        }));
        summaryNote =
          'Demo Mode active: PyTorch Siamese ResNet34 U-Net weights are not loaded in this runtime. Displayed building polygons represent pre-labeled synthetic sample annotations for workflow demonstration.';
      }

      const now = new Date().toISOString();
      const assessment: Assessment = {
        id: `asm-${crypto.randomUUID().slice(0, 8)}`,
        title: input.title.trim(),
        sectorName: input.sectorName?.trim() || 'Pixel-Coordinate Assessment Sector',
        disasterType: input.disasterType,
        preImageUrl: input.preImageUrl,
        postImageUrl: input.postImageUrl,
        imageWidth: input.imageWidth ?? 1200,
        imageHeight: input.imageHeight ?? 900,
        georeferenced: false,
        analysisMode,
        isDemoData,
        confidenceThreshold: input.confidenceThreshold,
        status: polygons.some((p) => p.damageClass === 'destroyed' || p.damageClass === 'major_damage')
          ? 'needs_review'
          : 'completed',
        createdBy: user.id,
        createdByName: user.name,
        createdAt: now,
        updatedAt: now,
        notes: input.notes?.trim() ? `${input.notes.trim()} — ${summaryNote}` : summaryNote,
        polygons,
        summary: computeSummary(polygons),
      };

      db.assessments.unshift(assessment);
      appendActivity(db, {
        action: analysisMode === 'gemini_vision' ? 'Gemini Vision analysis run' : 'Demo analysis run',
        detail: `${assessment.title} identified ${polygons.length} preliminary building regions.`,
        actorName: user.name,
        category: 'assessment',
      });
      saveDb(db);

      res.status(201).json({ assessment, disclaimer: GROUND_VERIFICATION_DISCLAIMER });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to run image analysis.';
      res.status(502).json({ error: message });
    }
  });

  // --- Model Metrics (Strictly Honest — Zero Fabricated Scores) ---
  app.get('/api/model/metrics', requireAuth, (_req, res) => {
    const payload: ModelMetricsPayload = {
      architecture: 'Siamese ResNet34 U-Net (Target Architecture)',
      dataset: 'xBD / xView2 Building Damage Assessment Benchmark',
      pytorchWeightsLoaded: false,
      evaluationStatus: 'Not Yet Evaluated',
      demoModeActive: true,
      geminiVisionConfigured: isGeminiConfigured(),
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
      notes: [
        'No trained PyTorch Siamese ResNet34 U-Net checkpoint is loaded in this web container.',
        'Precision, recall, F1-score, IoU, and confusion-matrix counts are intentionally withheld until verified evaluation artifacts are produced on a held-out xBD split.',
        'When GEMINI_API_KEY is configured, users may run experimental multimodal Vision analysis via the server-side Gemini endpoint, clearly distinguished from trained segmentation weights.',
      ],
    };

    res.json(payload);
  });

  // --- Priority Zones ---
  app.get('/api/priority-zones', requireAuth, (_req, res) => {
    const db = loadDb();
    const zones = computePriorityZones(db.assessments, db.settings.priorityWeights);
    res.json({
      zones,
      weights: db.settings.priorityWeights,
      formulaDescription:
        'Severity Score = min(100, ((Destroyed × W_d + Major × W_m + Minor × W_n) / Total) × 18 + log10(Total + 1) × W_density × 10)',
    });
  });

  // --- Batch Processing ---
  function processNextBatchItem(batchId: string) {
    const db = loadDb();
    const batch = db.batches.find((b) => b.id === batchId);
    if (!batch || batch.status !== 'running') return;

    const nextItem = batch.items.find((i) => i.status === 'queued');
    if (!nextItem) {
      batch.status = batch.failedItems > 0 ? 'completed_with_errors' : 'completed';
      batch.updatedAt = new Date().toISOString();
      appendActivity(db, {
        action: 'Batch completed',
        detail: `${batch.name}: ${batch.completedItems}/${batch.totalItems} succeeded, ${batch.failedItems} failed.`,
        actorName: 'Batch Queue',
        category: 'batch',
      });
      saveDb(db);
      return;
    }

    nextItem.status = 'processing';
    batch.updatedAt = new Date().toISOString();
    saveDb(db);

    setTimeout(async () => {
      const freshDb = loadDb();
      const freshBatch = freshDb.batches.find((b) => b.id === batchId);
      if (!freshBatch || freshBatch.status !== 'running') return;
      const item = freshBatch.items.find((i) => i.id === nextItem.id);
      if (!item) return;

      try {
        const sample = SAMPLE_IMAGE_PAIRS.find((s) => s.id === item.samplePairId);
        if (!sample) {
          throw new Error(`Sample pair "${item.samplePairId}" was not found.`);
        }

        let polygons: BuildingPolygon[];
        let isDemoData = true;
        let analysisMode: Assessment['analysisMode'] = 'demo_sample';
        let noteText =
          'Processed by Batch Queue in Demo Mode (synthetic pixel-coordinate sample annotations).';

        if (freshBatch.mode === 'gemini_vision') {
          if (!isGeminiConfigured()) {
            throw new Error('GEMINI_API_KEY is not configured for batch vision jobs.');
          }
          const result = await analyzePairWithGemini({
            preImageUrl: sample.preImageUrl,
            postImageUrl: sample.postImageUrl,
            disasterType: sample.disasterType,
            confidenceThreshold: freshDb.settings.defaultConfidenceThreshold,
          });
          polygons = result.polygons;
          noteText = result.summaryNote;
          isDemoData = false;
          analysisMode = 'gemini_vision';
        } else {
          polygons = sample.polygons.map((p, idx) => ({
            ...p,
            id: `bt-${Date.now()}-${idx + 1}`,
          }));
        }

        const now = new Date().toISOString();
        const assessment: Assessment = {
          id: `asm-${crypto.randomUUID().slice(0, 8)}`,
          title: `${freshBatch.name} — ${sample.title.split('—')[0].trim()}`,
          sectorName: sample.sectorLabel,
          disasterType: sample.disasterType,
          preImageUrl: sample.preImageUrl,
          postImageUrl: sample.postImageUrl,
          imageWidth: sample.width,
          imageHeight: sample.height,
          georeferenced: false,
          analysisMode,
          isDemoData,
          confidenceThreshold: freshDb.settings.defaultConfidenceThreshold,
          status: 'needs_review',
          createdBy: freshBatch.createdBy,
          createdByName: 'Batch Queue',
          createdAt: now,
          updatedAt: now,
          notes: noteText,
          polygons,
          summary: computeSummary(polygons),
        };

        freshDb.assessments.unshift(assessment);
        item.status = 'completed';
        item.assessmentId = assessment.id;
        item.processedAt = now;
        freshBatch.completedItems += 1;
      } catch (err) {
        item.status = 'failed';
        item.errorMessage = err instanceof Error ? err.message : 'Batch item processing failed.';
        item.processedAt = new Date().toISOString();
        freshBatch.failedItems += 1;
      }

      freshBatch.updatedAt = new Date().toISOString();
      saveDb(freshDb);
      processNextBatchItem(batchId);
    }, 850);
  }

  app.get('/api/batches', requireAuth, (_req, res) => {
    const db = loadDb();
    const batches = [...db.batches].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    res.json({ batches });
  });

  app.get('/api/batches/:id', requireAuth, (req, res) => {
    const db = loadDb();
    const batch = db.batches.find((b) => b.id === req.params.id);
    if (!batch) {
      res.status(404).json({ error: 'Batch job not found.' });
      return;
    }
    res.json({ batch });
  });

  app.post('/api/batches', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const user = db.users.find((u) => u.id === req.auth?.sub);
    if (!user) {
      res.status(401).json({ error: 'Account not found.' });
      return;
    }

    const parsed = createBatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide a batch name and at least one sample pair.' });
      return;
    }

    const items: BatchItem[] = parsed.data.samplePairIds.map((samplePairId, idx) => {
      const sample = SAMPLE_IMAGE_PAIRS.find((s) => s.id === samplePairId);
      return {
        id: `bi-${Date.now()}-${idx + 1}`,
        title: sample?.title ?? `Unknown Pair (${samplePairId})`,
        samplePairId,
        disasterType: (sample?.disasterType ?? 'other') as DisasterType,
        status: 'queued',
      };
    });

    const now = new Date().toISOString();
    const batch: BatchJob = {
      id: `bat-${crypto.randomUUID().slice(0, 8)}`,
      name: parsed.data.name.trim(),
      mode: parsed.data.mode,
      status: 'running',
      totalItems: items.length,
      completedItems: 0,
      failedItems: 0,
      createdBy: user.id,
      createdAt: now,
      updatedAt: now,
      items,
    };

    db.batches.unshift(batch);
    appendActivity(db, {
      action: 'Batch created',
      detail: `${batch.name} queued with ${batch.totalItems} pair(s) (${batch.mode === 'demo_sample' ? 'Demo Mode' : 'Gemini Vision'}).`,
      actorName: user.name,
      category: 'batch',
    });
    saveDb(db);

    processNextBatchItem(batch.id);
    res.status(201).json({ batch });
  });

  app.post('/api/batches/:id/action', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const batch = db.batches.find((b) => b.id === req.params.id);
    if (!batch) {
      res.status(404).json({ error: 'Batch job not found.' });
      return;
    }

    const action = req.body?.action;
    if (action === 'pause') {
      if (batch.status === 'running') {
        batch.status = 'paused';
        batch.updatedAt = new Date().toISOString();
        saveDb(db);
      }
    } else if (action === 'resume') {
      if (batch.status === 'paused' || batch.status === 'queued') {
        batch.status = 'running';
        batch.updatedAt = new Date().toISOString();
        saveDb(db);
        processNextBatchItem(batch.id);
      }
    } else if (action === 'retry_failed') {
      let resetCount = 0;
      for (const item of batch.items) {
        if (item.status === 'failed') {
          item.status = 'queued';
          item.errorMessage = undefined;
          resetCount += 1;
        }
      }
      if (resetCount > 0) {
        batch.failedItems = Math.max(0, batch.failedItems - resetCount);
        batch.status = 'running';
        batch.updatedAt = new Date().toISOString();
        saveDb(db);
        processNextBatchItem(batch.id);
      }
    } else {
      res.status(400).json({ error: 'Unsupported batch action.' });
      return;
    }

    res.json({ batch });
  });

  // --- Reports & Exports ---
  app.get('/api/reports/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const assessment = db.assessments.find((a) => a.id === req.params.id);
    if (!assessment) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }

    const format = typeof req.query.format === 'string' ? req.query.format.toLowerCase() : 'json';
    const zones = computePriorityZones([assessment], db.settings.priorityWeights);

    appendActivity(db, {
      action: 'Report exported',
      detail: `${assessment.title} exported as ${format.toUpperCase()}.`,
      actorName: req.auth?.email ?? 'User',
      category: 'report',
    });
    saveDb(db);

    if (format === 'csv') {
      const headers = [
        'building_id',
        'label',
        'zone_name',
        'damage_class',
        'confidence',
        'footprint_area_px',
        'verification_status',
        'notes',
      ];
      const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
      const rows = assessment.polygons.map((p) =>
        [
          p.id,
          p.label,
          p.zoneName,
          p.damageClass,
          p.confidence,
          p.footprintAreaPx,
          p.verificationStatus,
          p.estimatedImpactNote,
        ]
          .map(escape)
          .join(',')
      );
      const csv = [headers.join(','), ...rows].join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="sitescan-${assessment.id}.csv"`);
      res.send(csv);
      return;
    }

    if (format === 'geojson') {
      // Strictly pixel-coordinate GeoJSON FeatureCollection with non-geographic CRS notice
      const featureCollection = {
        type: 'FeatureCollection',
        name: `sitescan-${assessment.id}-pixel-space`,
        properties: {
          assessmentId: assessment.id,
          title: assessment.title,
          coordinateSpace: 'normalized_image_pixels_0_1000',
          georeferenced: false,
          isDemoData: assessment.isDemoData,
          disclaimer: GROUND_VERIFICATION_DISCLAIMER,
        },
        features: assessment.polygons.map((p) => {
          const closedRing = [...p.points, p.points[0]];
          return {
            type: 'Feature',
            geometry: {
              type: 'Polygon',
              coordinates: [closedRing],
            },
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
          };
        }),
      };
      res.setHeader('Content-Type', 'application/geo+json; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="sitescan-${assessment.id}.geojson"`
      );
      res.send(JSON.stringify(featureCollection, null, 2));
      return;
    }

    // Default structured JSON report
    res.json({
      generatedAt: new Date().toISOString(),
      disclaimer: GROUND_VERIFICATION_DISCLAIMER,
      methodology: {
        coordinateSpace: assessment.georeferenced ? 'georeferenced' : 'normalized_image_pixels_0_1000',
        analysisMode: assessment.analysisMode,
        isDemoData: assessment.isDemoData,
        pytorchWeightsLoaded: false,
        priorityWeights: db.settings.priorityWeights,
      },
      assessment,
      priorityZones: zones,
    });
  });

  // --- Settings ---
  app.get('/api/settings', requireAuth, (_req, res) => {
    const db = loadDb();
    res.json({ settings: db.settings });
  });

  app.patch('/api/settings', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
    const parsed = updateSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid settings update.' });
      return;
    }

    const db = loadDb();
    if (typeof parsed.data.allowRegistration === 'boolean') {
      db.settings.allowRegistration = parsed.data.allowRegistration;
    }
    if (typeof parsed.data.defaultConfidenceThreshold === 'number') {
      db.settings.defaultConfidenceThreshold = parsed.data.defaultConfidenceThreshold;
    }
    if (typeof parsed.data.organizationName === 'string') {
      db.settings.organizationName = parsed.data.organizationName.trim();
    }
    if (parsed.data.priorityWeights) {
      db.settings.priorityWeights = parsed.data.priorityWeights;
    }

    appendActivity(db, {
      action: 'Settings updated',
      detail: 'Workspace configuration and priority scoring weights updated by administrator.',
      actorName: req.auth?.email ?? 'Admin',
      category: 'settings',
    });
    saveDb(db);

    res.json({ settings: db.settings });
  });

  // Return real JSON 404 for unknown API endpoints instead of falling through to SPA HTML
  app.all('/api/*', (req, res) => {
    res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.path}` });
  });

  // Serve Vite middlewares in dev, static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');
  const distIndex = path.join(distDir, 'index.html');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distIndex)) {
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req, res) => {
      // Do not mask missing static assets (JS/CSS/images/fonts) as HTML
      if (/\.[a-zA-Z0-9]{2,8}$/.test(req.path)) {
        res.status(404).send('Asset not found');
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(distIndex);
    });
  } else {
    console.error(`Production build missing at ${distIndex}. Run "npm run build" before starting.`);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SiteScan-AI server running on http://localhost:${PORT} (${isProd ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SiteScan-AI server:', err);
  process.exit(1);
});
