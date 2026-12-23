import React from 'react';
import { BookOpen, Layers, ShieldAlert, ShieldCheck } from 'lucide-react';
import { DAMAGE_META, type DamageClass } from '../types/domain';
import { DisclaimerBanner, PageHeader } from '../components/ui/Common';

export function MethodologyPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Methodology & Responsible AI"
        description="Technical overview of the target damage assessment pipeline, priority scoring formula, coordinate handling, and operational limitations."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="surface-card rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-accent-token" />
            <h2 className="font-display text-base font-semibold text-primary-token">
              01. Target Model Architecture
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-secondary-token">
            SiteScan-AI is designed around a <strong>Siamese ResNet34 U-Net</strong> encoder-decoder
            architecture trained on paired pre-disaster and post-disaster optical satellite tiles
            from the <strong>xBD / xView2</strong> benchmark. Shared encoder weights extract aligned
            spatial features from both timestamps before feature differencing feeds localization and
            four-class damage classification heads.
          </p>
          <p className="text-xs text-muted-token">
            Current web runtime status: PyTorch checkpoint weights are not loaded. All sample
            analyses are explicitly marked as Demo Mode.
          </p>
        </section>

        <section className="surface-card rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-accent-token" />
            <h2 className="font-display text-base font-semibold text-primary-token">
              02. Coordinate & Georeferencing Policy
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-secondary-token">
            Geographic latitude and longitude coordinates are only displayed when verified spatial
            metadata (such as GeoTIFF projection headers) accompanies the imagery. For standard
            PNG/JPEG pairs and synthetic demo samples, SiteScan-AI uses a normalized{' '}
            <span className="font-mono">0–1000</span> pixel-coordinate grid inside Leaflet{' '}
            <span className="font-mono">CRS.Simple</span> to avoid inventing real-world disaster
            locations.
          </p>
        </section>
      </div>

      {/* 4-Class Scale */}
      <section className="surface-card rounded-xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-primary-token">
          03. Building Damage Classification Scale
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(['no_damage', 'minor_damage', 'major_damage', 'destroyed'] as DamageClass[]).map(
            (cls) => {
              const meta = DAMAGE_META[cls];
              return (
                <div key={cls} className="surface-elevated rounded-lg p-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-sm shrink-0"
                      style={{ backgroundColor: meta.color }}
                    />
                    <span className="text-sm font-semibold text-primary-token">{meta.label}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-muted-token">{meta.description}</p>
                </div>
              );
            }
          )}
        </div>
      </section>

      {/* Priority Formula & Limitations */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="surface-card rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[#F97316]" />
            <h2 className="font-display text-base font-semibold text-primary-token">
              04. Priority Zone Scoring Formula
            </h2>
          </div>
          <p className="font-mono text-xs surface-elevated rounded-lg p-3.5 text-primary-token leading-relaxed">
            Score = min(100, ((D × W_d + M × W_m + N × W_n) / Total) × 18 + log10(Total + 1) × W_density × 10)
          </p>
          <p className="text-xs leading-relaxed text-muted-token">
            Where D = Destroyed count, M = Major damage count, N = Minor damage count, and weights
            are administrator-configurable under Settings. Priority scores are triage aids rather
            than confirmed emergency deployment orders.
          </p>
        </section>

        <section className="surface-card rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#22C55E]" />
            <h2 className="font-display text-base font-semibold text-primary-token">
              05. Known Limitations
            </h2>
          </div>
          <ul className="space-y-1.5 text-sm text-secondary-token list-disc pl-5">
            <li>Overhead imagery cannot detect internal structural compromise or foundation cracks.</li>
            <li>Cloud cover, haze, shadows, and off-nadir angles reduce classification reliability.</li>
            <li>Experimental Gemini Vision output is uncalibrated and not a substitute for trained segmentation models.</li>
            <li>Always pair remote triage with qualified structural engineering field inspection.</li>
          </ul>
        </section>
      </div>

      <DisclaimerBanner />
    </div>
  );
}
