import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import type { BuildingPolygon, DamageClass, DisasterType } from '../src/types/domain.ts';

function getApiKey(): string {
  return process.env.GEMINI_API_KEY?.trim() ?? '';
}

export function isGeminiConfigured(): boolean {
  const key = getApiKey();
  return key.length > 0 && key !== 'MY_GEMINI_API_KEY';
}

let cachedKey = '';
let sharedAi: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI {
  const key = getApiKey();
  if (!sharedAi || cachedKey !== key) {
    cachedKey = key;
    sharedAi = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return sharedAi;
}

export async function verifyGeminiConnection(): Promise<{
  ok: true;
  model: string;
  latencyMs: number;
  checkedAt: string;
}> {
  if (!isGeminiConfigured()) {
    throw new Error('GEMINI_API_KEY is not configured on the backend server.');
  }
  const started = Date.now();
  const ai = getAiClient();
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: 'Reply with exactly OK.',
    generation_config: { thinking_level: 'minimal' },
    store: false,
  });
  const reply = interaction.output_text?.trim() ?? '';
  if (!reply) {
    throw new Error('Gemini API responded without text output.');
  }
  return {
    ok: true,
    model: 'gemini-helium',
    latencyMs: Date.now() - started,
    checkedAt: new Date().toISOString(),
  };
}

interface ImageBlock {
  mimeType: string;
  base64: string;
}

function loadImageAsBlock(urlOrDataUrl: string): ImageBlock | null {
  if (urlOrDataUrl.startsWith('data:image/')) {
    const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/s.exec(urlOrDataUrl);
    if (!match) return null;
    return { mimeType: match[1] === 'image/jpg' ? 'image/jpeg' : match[1], base64: match[2] };
  }

  // Only allow resolving safe relative /src/assets/images/ files strictly confined inside that dir
  if (urlOrDataUrl.startsWith('/src/assets/images/')) {
    const rel = urlOrDataUrl.slice(1);
    const candidateRoots = [
      path.resolve(process.cwd(), 'src', 'assets', 'images'),
      path.resolve(process.cwd(), 'dist', 'src', 'assets', 'images'),
    ];
    for (let i = 0; i < candidateRoots.length; i++) {
      const baseDir = candidateRoots[i];
      const prefix = i === 0 ? rel : path.join('dist', rel);
      const candidate = path.resolve(process.cwd(), prefix);
      if (!candidate.startsWith(baseDir + path.sep)) continue;
      if (fs.existsSync(candidate)) {
        const ext = path.extname(candidate).toLowerCase();
        const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
        return { mimeType, base64: fs.readFileSync(candidate).toString('base64') };
      }
    }
    return null;
  }

  return null;
}

const ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    summaryNote: {
      type: 'string',
      description: 'Concise factual summary of visible pre/post differences and confidence caveats.',
    },
    buildings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          zoneName: { type: 'string' },
          damageClass: {
            type: 'string',
            enum: ['no_damage', 'minor_damage', 'major_damage', 'destroyed'],
          },
          confidence: { type: 'number' },
          xMin: { type: 'number' },
          yMin: { type: 'number' },
          xMax: { type: 'number' },
          yMax: { type: 'number' },
          estimatedImpactNote: { type: 'string' },
        },
        required: [
          'label',
          'zoneName',
          'damageClass',
          'confidence',
          'xMin',
          'yMin',
          'xMax',
          'yMax',
          'estimatedImpactNote',
        ],
      },
    },
  },
  required: ['summaryNote', 'buildings'],
};

export async function analyzePairWithGemini(input: {
  preImageUrl: string;
  postImageUrl: string;
  disasterType: DisasterType;
  confidenceThreshold: number;
}): Promise<{ polygons: BuildingPolygon[]; summaryNote: string }> {
  if (!isGeminiConfigured()) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const preBlock = loadImageAsBlock(input.preImageUrl);
  const postBlock = loadImageAsBlock(input.postImageUrl);

  if (!preBlock || !postBlock) {
    throw new Error('Unable to read pre-disaster or post-disaster image data for vision analysis.');
  }

  const ai = getAiClient();
  const prompt = `Compare these two overhead satellite images (first: pre-disaster, second: post-disaster). Disaster context: ${input.disasterType}.
Identify up to 14 visible building footprints in the POST-DISASTER image using normalized pixel coordinates on a 0 to 1000 scale (xMin, yMin, xMax, yMax).
Classify each building strictly as one of: "no_damage", "minor_damage", "major_damage", "destroyed".
Assign realistic zoneName groups (e.g. "North Block", "Central Sector", "East Corridor") and conservative confidence estimates between 0.50 and 0.94.
Keep notes strictly factual and preliminary — never claim confirmed structural safety or invent real geographic coordinates.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: [
      { type: 'image', mime_type: preBlock.mimeType, data: preBlock.base64 },
      { type: 'image', mime_type: postBlock.mimeType, data: postBlock.base64 },
      { type: 'text', text: prompt },
    ],
    system_instruction:
      'You are a careful remote-sensing decision-support assistant. Return strict JSON adhering to the schema. Never invent latitude/longitude coordinates.',
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: ANALYSIS_SCHEMA,
    },
    store: false,
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('Gemini Vision returned an empty analysis response.');
  }

  const parsed = JSON.parse(rawText) as {
    summaryNote: string;
    buildings: Array<{
      label: string;
      zoneName: string;
      damageClass: DamageClass;
      confidence: number;
      xMin: number;
      yMin: number;
      xMax: number;
      yMax: number;
      estimatedImpactNote: string;
    }>;
  };

  const polygons: BuildingPolygon[] = (parsed.buildings ?? []).map((b, idx) => {
    const x1 = Math.max(0, Math.min(990, Math.round(b.xMin)));
    const y1 = Math.max(0, Math.min(990, Math.round(b.yMin)));
    const x2 = Math.max(x1 + 10, Math.min(1000, Math.round(b.xMax)));
    const y2 = Math.max(y1 + 10, Math.min(1000, Math.round(b.yMax)));
    const conf = Math.max(0.45, Math.min(0.96, Number(b.confidence.toFixed(2))));

    return {
      id: `gv-${Date.now()}-${idx + 1}`,
      label: b.label || `Structure ${idx + 1}`,
      zoneName: b.zoneName || 'Primary Sector',
      damageClass: b.damageClass,
      confidence: conf,
      points: [
        [x1, y1],
        [x2, y1],
        [x2, y2],
        [x1, y2],
      ],
      footprintAreaPx: (x2 - x1) * (y2 - y1),
      estimatedImpactNote: b.estimatedImpactNote || 'Preliminary visual comparison estimate.',
      verificationStatus:
        b.damageClass === 'destroyed' || b.damageClass === 'major_damage'
          ? 'flagged_for_ground_check'
          : 'preliminary',
    };
  });

  return {
    polygons,
    summaryNote:
      parsed.summaryNote ||
      'Preliminary Gemini Vision comparison completed. Requires professional ground verification.',
  };
}
