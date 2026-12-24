export type UserRole = 'admin' | 'coordinator';

export type DamageClass = 'no_damage' | 'minor_damage' | 'major_damage' | 'destroyed';

export type DisasterType = 'flood' | 'storm' | 'earthquake' | 'wildfire' | 'other';

export interface UserPublic {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  organization: string;
  createdAt: string;
}

export interface BuildingPolygon {
  id: string;
  label: string;
  zoneName: string;
  damageClass: DamageClass;
  confidence: number;
  /** Normalized 0-1000 image pixel coordinates (no fake lat/lng). */
  points: Array<[number, number]>;
  footprintAreaPx: number;
  estimatedImpactNote: string;
  verificationStatus: 'preliminary' | 'flagged_for_ground_check' | 'reviewed';
}

export interface SampleImagePair {
  id: string;
  title: string;
  disasterType: DisasterType;
  sectorLabel: string;
  description: string;
  preImageUrl: string;
  postImageUrl: string;
  width: number;
  height: number;
  georeferenced: boolean;
  isDemoSample: true;
  polygons: BuildingPolygon[];
}

export interface AssessmentSummary {
  totalBuildings: number;
  noDamage: number;
  minorDamage: number;
  majorDamage: number;
  destroyed: number;
  damagedBuildings: number;
  meanConfidence: number;
  criticalCount: number;
}

export interface Assessment {
  id: string;
  title: string;
  sectorName: string;
  disasterType: DisasterType;
  preImageUrl: string;
  postImageUrl: string;
  imageWidth: number;
  imageHeight: number;
  georeferenced: boolean;
  analysisMode: 'demo_sample' | 'gemini_vision';
  isDemoData: boolean;
  confidenceThreshold: number;
  status: 'completed' | 'needs_review' | 'failed';
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  notes: string;
  polygons: BuildingPolygon[];
  summary: AssessmentSummary;
}

export interface PriorityWeights {
  destroyed: number;
  majorDamage: number;
  minorDamage: number;
  densityFactor: number;
}

export interface PriorityZone {
  id: string;
  assessmentId: string;
  assessmentTitle: string;
  zoneName: string;
  disasterType: DisasterType;
  totalBuildings: number;
  destroyed: number;
  majorDamage: number;
  minorDamage: number;
  noDamage: number;
  meanConfidence: number;
  severityScore: number;
  priorityTier: 'Critical' | 'High' | 'Moderate' | 'Low';
  formulaBreakdown: string;
  isDemoData: boolean;
}

export interface BatchItem {
  id: string;
  title: string;
  samplePairId: string;
  disasterType: DisasterType;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  assessmentId?: string;
  errorMessage?: string;
  processedAt?: string;
}

export interface BatchJob {
  id: string;
  name: string;
  mode: 'demo_sample' | 'gemini_vision';
  status: 'queued' | 'running' | 'paused' | 'completed' | 'completed_with_errors';
  totalItems: number;
  completedItems: number;
  failedItems: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  items: BatchItem[];
}

export interface ActivityEvent {
  id: string;
  action: string;
  detail: string;
  actorName: string;
  category: 'assessment' | 'batch' | 'auth' | 'report' | 'settings';
  createdAt: string;
}

export interface ModelMetricsPayload {
  architecture: string;
  dataset: string;
  pytorchWeightsLoaded: boolean;
  evaluationStatus: 'Not Yet Evaluated' | 'Evaluated';
  demoModeActive: boolean;
  geminiVisionConfigured: boolean;
  classes: DamageClass[];
  metrics: {
    accuracy: number | null;
    precision: number | null;
    recall: number | null;
    f1Score: number | null;
    meanIoU: number | null;
  };
  perClassMetrics: Array<{
    damageClass: DamageClass;
    label: string;
    precision: number | null;
    recall: number | null;
    f1Score: number | null;
    support: number | null;
  }>;
  disasterCategoryEvaluation: Array<{
    disasterType: DisasterType;
    label: string;
    status: string;
    f1Score: number | null;
    sampleCount: number | null;
  }>;
  workspaceStats?: {
    totalAssessments: number;
    geminiVisionRuns: number;
    demoRuns: number;
    totalBuildings: number;
    reviewedBuildings: number;
    flaggedBuildings: number;
    meanConfidence: number | null;
    observedClassCounts: Record<DamageClass, number>;
    observedDisasterCounts: Record<DisasterType, number>;
  };
  notes: string[];
}

export interface SystemSettings {
  allowRegistration: boolean;
  defaultConfidenceThreshold: number;
  priorityWeights: PriorityWeights;
  organizationName: string;
}

export interface HealthStatus {
  status: 'ok';
  timestamp: string;
  persistence: 'file_store_ready';
  aiModelStatus: {
    siameseResNetLoaded: boolean;
    demoModeActive: boolean;
    geminiVisionConfigured: boolean;
  };
  stats: {
    assessments: number;
    batches: number;
    users: number;
  };
}

export const DAMAGE_META: Record<
  DamageClass,
  {
    label: string;
    shortLabel: string;
    color: string;
    fillRgba: string;
    borderClass: string;
    textClass: string;
    bgClass: string;
    description: string;
  }
> = {
  no_damage: {
    label: 'No Damage',
    shortLabel: 'Intact',
    color: '#22C55E',
    fillRgba: 'rgba(34, 197, 94, 0.20)',
    borderClass: 'border-[#22C55E]/40',
    textClass: 'text-[#15803D] dark:text-[#4ADE80]',
    bgClass: 'bg-[#22C55E]/15',
    description: 'Roof geometry and surrounding footprint appear visually intact.',
  },
  minor_damage: {
    label: 'Minor Damage',
    shortLabel: 'Minor',
    color: '#EAB308',
    fillRgba: 'rgba(234, 179, 8, 0.24)',
    borderClass: 'border-[#EAB308]/45',
    textClass: 'text-[#A16207] dark:text-[#FACC15]',
    bgClass: 'bg-[#EAB308]/15',
    description: 'Localized roof distress, surface debris, or minor visible tarp coverage.',
  },
  major_damage: {
    label: 'Major Damage',
    shortLabel: 'Major',
    color: '#F97316',
    fillRgba: 'rgba(249, 115, 22, 0.28)',
    borderClass: 'border-[#F97316]/50',
    textClass: 'text-[#C2410C] dark:text-[#FB923C]',
    bgClass: 'bg-[#F97316]/15',
    description: 'Substantial partial roof failure, heavy debris field, or water inundation.',
  },
  destroyed: {
    label: 'Destroyed',
    shortLabel: 'Destroyed',
    color: '#EF4444',
    fillRgba: 'rgba(239, 68, 68, 0.34)',
    borderClass: 'border-[#EF4444]/55',
    textClass: 'text-[#B91C1C] dark:text-[#F87171]',
    bgClass: 'bg-[#EF4444]/15',
    description: 'Complete structural collapse or unrecoverable roof loss visible from overhead.',
  },
};

export const GROUND_VERIFICATION_DISCLAIMER =
  'AI-generated damage assessments are preliminary decision-support estimates and must be verified through professional ground assessment. SiteScan-AI does not determine structural safety.';
