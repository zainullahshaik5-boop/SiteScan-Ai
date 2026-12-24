import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  ActivityEvent,
  Assessment,
  AssessmentSummary,
  BatchJob,
  BuildingPolygon,
  PriorityWeights,
  PriorityZone,
  SampleImagePair,
  SystemSettings,
  UserPublic,
  UserRole,
} from '../src/types/domain.ts';
import {
  SAMPLE_IMAGE_PAIRS,
  computeSummary,
  computePriorityZones,
} from '../src/data/samplePairs.ts';
import { hashPassword } from './auth.ts';

export { SAMPLE_IMAGE_PAIRS, computeSummary, computePriorityZones };

export interface StoredUser extends UserPublic {
  passwordHash: string;
}

export interface DatabaseSchema {
  users: StoredUser[];
  assessments: Assessment[];
  batches: BatchJob[];
  activity: ActivityEvent[];
  settings: SystemSettings;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'sitescan-db.json');

function buildSeedDatabase(): DatabaseSchema {
  const now = new Date();
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600_000).toISOString();

  // Clearly labeled local development demo accounts (scrypt-hashed)
  const adminUser: StoredUser = {
    id: 'usr-admin-demo',
    name: 'Elena Vance',
    email: 'admin@sitescan.demo',
    role: 'admin',
    organization: 'SiteScan-AI Operations (Local Demo)',
    createdAt: hoursAgo(240),
    passwordHash: hashPassword('AdminDemo!2026'),
  };

  const coordUser: StoredUser = {
    id: 'usr-coord-demo',
    name: 'Marcus Chen',
    email: 'coordinator@sitescan.demo',
    role: 'coordinator',
    organization: 'Field Response Coordination (Local Demo)',
    createdAt: hoursAgo(192),
    passwordHash: hashPassword('CoordDemo!2026'),
  };

  const sampleA = SAMPLE_IMAGE_PAIRS[0];
  const sampleB = SAMPLE_IMAGE_PAIRS[1];

  const assessments: Assessment[] = [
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
      createdBy: coordUser.id,
      createdByName: coordUser.name,
      createdAt: hoursAgo(18),
      updatedAt: hoursAgo(18),
      notes: 'Baseline synthetic storm/flood comparison illustrating Demo Mode polygon inspection.',
      polygons: sampleA.polygons,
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
      createdBy: adminUser.id,
      createdByName: adminUser.name,
      createdAt: hoursAgo(42),
      updatedAt: hoursAgo(39),
      notes: 'Synthetic warehouse district seismic damage pair demonstrating priority zone ranking.',
      polygons: sampleB.polygons,
      summary: computeSummary(sampleB.polygons),
    },
  ];

  const batches: BatchJob[] = [
    {
      id: 'bat-demo-01',
      name: 'Demo Evaluation Pair Batch',
      mode: 'demo_sample',
      status: 'completed',
      totalItems: 2,
      completedItems: 2,
      failedItems: 0,
      createdBy: adminUser.id,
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

  const activity: ActivityEvent[] = [
    {
      id: 'act-1',
      action: 'Demo assessment loaded',
      detail: 'Coastal Residential Block — Storm Surge Demo initialized with 18 pixel-coordinate regions.',
      actorName: coordUser.name,
      category: 'assessment',
      createdAt: hoursAgo(18),
    },
    {
      id: 'act-2',
      action: 'Batch run completed',
      detail: 'Demo Evaluation Pair Batch processed 2 sample image pairs (Demo Mode).',
      actorName: adminUser.name,
      category: 'batch',
      createdAt: hoursAgo(39),
    },
    {
      id: 'act-3',
      action: 'Demo assessment loaded',
      detail: 'Logistics & Harbor District — Seismic Demo initialized with 12 pixel-coordinate regions.',
      actorName: adminUser.name,
      category: 'assessment',
      createdAt: hoursAgo(42),
    },
  ];

  const settings: SystemSettings = {
    allowRegistration: true,
    defaultConfidenceThreshold: 0.65,
    priorityWeights: {
      destroyed: 4,
      majorDamage: 2.5,
      minorDamage: 1,
      densityFactor: 1.5,
    },
    organizationName: 'SiteScan-AI Humanitarian Coordination Hub',
  };

  return { users: [adminUser, coordUser], assessments, batches, activity, settings };
}

let cachedDb: DatabaseSchema | null = null;
let cachedMtimeMs = 0;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadDb(): DatabaseSchema {
  ensureDataDir();

  if (fs.existsSync(DB_PATH)) {
    try {
      const stat = fs.statSync(DB_PATH);
      if (cachedDb && stat.mtimeMs === cachedMtimeMs) {
        return cachedDb;
      }
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      cachedDb = JSON.parse(raw) as DatabaseSchema;
      cachedMtimeMs = stat.mtimeMs;
      return cachedDb;
    } catch {
      if (cachedDb) return cachedDb;
      // Fall back to fresh seed if unreadable
    }
  }

  cachedDb = buildSeedDatabase();
  saveDb(cachedDb);
  return cachedDb;
}

export function saveDb(db: DatabaseSchema): void {
  ensureDataDir();
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
  cachedDb = db;
  try {
    cachedMtimeMs = fs.statSync(DB_PATH).mtimeMs;
  } catch {
    cachedMtimeMs = 0;
  }
}

export function toPublicUser(user: StoredUser): UserPublic {
  const { passwordHash: _ignored, ...pub } = user;
  return pub;
}

export function appendActivity(
  db: DatabaseSchema,
  event: Omit<ActivityEvent, 'id' | 'createdAt'>
): void {
  db.activity.unshift({
    ...event,
    id: `act-${crypto.randomUUID().slice(0, 8)}`,
    createdAt: new Date().toISOString(),
  });
  if (db.activity.length > 60) {
    db.activity = db.activity.slice(0, 60);
  }
}

export function findUserByEmail(db: DatabaseSchema, email: string): StoredUser | undefined {
  const normalized = email.trim().toLowerCase();
  return db.users.find((u) => u.email.toLowerCase() === normalized);
}

export function createUser(
  db: DatabaseSchema,
  input: { name: string; email: string; password: string; role?: UserRole; organization?: string }
): StoredUser {
  const user: StoredUser = {
    id: `usr-${crypto.randomUUID().slice(0, 8)}`,
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    role: input.role ?? 'coordinator',
    organization: input.organization?.trim() || 'Partner Response Unit',
    createdAt: new Date().toISOString(),
    passwordHash: hashPassword(input.password),
  };
  db.users.push(user);
  saveDb(db);
  return user;
}

export function createFederatedUser(
  db: DatabaseSchema,
  input: { name: string; email: string; role: UserRole; organization?: string }
): StoredUser {
  const user: StoredUser = {
    id: `usr-${crypto.randomUUID().slice(0, 8)}`,
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    role: input.role,
    organization: input.organization?.trim() || 'Partner Response Unit',
    createdAt: new Date().toISOString(),
    // Sentinel lacks a ':' delimiter so password verification always returns false
    passwordHash: 'firebase-oauth-only',
  };
  db.users.push(user);
  saveDb(db);
  return user;
}
