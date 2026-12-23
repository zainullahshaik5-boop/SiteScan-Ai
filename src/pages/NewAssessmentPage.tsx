import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ImagePlus, Loader2, ScanSearch, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, ApiError } from '../services/api';
import type { Assessment, DisasterType, SampleImagePair } from '../types/domain';
import { DisclaimerBanner, PageHeader, SafeImage } from '../components/ui/Common';

const MAX_FILE_BYTES = 9 * 1024 * 1024;
const ALLOWED_MIME = ['image/png', 'image/jpeg', 'image/webp'];

export function NewAssessmentPage() {
  const { health } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [samples, setSamples] = useState<SampleImagePair[]>([]);
  const [sourceType, setSourceType] = useState<'sample' | 'upload'>('sample');
  const [selectedSampleId, setSelectedSampleId] = useState<string>('');

  const [preFileUrl, setPreFileUrl] = useState('');
  const [postFileUrl, setPostFileUrl] = useState('');
  const [preName, setPreName] = useState('');
  const [postName, setPostName] = useState('');

  const [title, setTitle] = useState('');
  const [sectorName, setSectorName] = useState('');
  const [disasterType, setDisasterType] = useState<DisasterType>('flood');
  const [analysisMode, setAnalysisMode] = useState<'demo_sample' | 'gemini_vision'>('demo_sample');
  const [confidenceThreshold, setConfidenceThreshold] = useState(0.65);
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Assessment | null>(null);

  useEffect(() => {
    void api.getSamples().then((res) => {
      setSamples(res.samples);
      if (res.samples.length > 0) {
        const first = res.samples[0];
        setSelectedSampleId(first.id);
        setTitle(`${first.title.split('—')[0].trim()} — Review`);
        setSectorName(first.sectorLabel);
        setDisasterType(first.disasterType);
      }
    });
  }, []);

  const selectedSample = samples.find((s) => s.id === selectedSampleId) ?? null;

  const handleSelectSample = (sample: SampleImagePair) => {
    setSourceType('sample');
    setSelectedSampleId(sample.id);
    setTitle(`${sample.title.split('—')[0].trim()} — Assessment`);
    setSectorName(sample.sectorLabel);
    setDisasterType(sample.disasterType);
    setError(null);
  };

  const handleFileChange = (which: 'pre' | 'post', file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!ALLOWED_MIME.includes(file.type)) {
      setError('Only PNG, JPEG, or WebP satellite images are supported.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('Image exceeds the 9 MB maximum upload size.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (which === 'pre') {
        setPreFileUrl(dataUrl);
        setPreName(file.name);
      } else {
        setPostFileUrl(dataUrl);
        setPostName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const activePreUrl = sourceType === 'sample' ? selectedSample?.preImageUrl ?? '' : preFileUrl;
  const activePostUrl = sourceType === 'sample' ? selectedSample?.postImageUrl ?? '' : postFileUrl;

  const canAdvanceStep1 = Boolean(activePreUrl && activePostUrl);

  const handleRunAnalysis = async () => {
    setError(null);
    if (!title.trim()) {
      setError('Please enter a descriptive assessment title.');
      return;
    }
    if (!activePreUrl || !activePostUrl) {
      setError('Both pre-disaster and post-disaster images are required.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.runPrediction({
        title: title.trim(),
        sectorName: sectorName.trim() || 'Pixel-Coordinate Sector',
        disasterType,
        mode: analysisMode,
        samplePairId: sourceType === 'sample' ? selectedSampleId : undefined,
        preImageUrl: activePreUrl,
        postImageUrl: activePostUrl,
        confidenceThreshold,
        notes: notes.trim() || undefined,
      });
      setCreated(res.assessment);
      setStep(3);
      notify(
        'Assessment complete',
        `Saved with ${res.assessment.summary.totalBuildings} preliminary building regions.`,
        'success'
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to execute analysis.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="New Assessment"
        description="Select a synthetic demo pair or upload your own pre/post satellite imagery to run damage estimation."
      />

      {/* Stepper */}
      <div className="surface-card flex flex-wrap items-center gap-6 rounded-xl px-5 py-4">
        {[
          { num: 1, label: 'Select or Upload Images' },
          { num: 2, label: 'Configure & Run Analysis' },
          { num: 3, label: 'Review Results' },
        ].map((item) => (
          <button
            key={item.num}
            type="button"
            disabled={item.num === 3 && !created}
            onClick={() => {
              if (item.num <= 2 || created) setStep(item.num as 1 | 2 | 3);
            }}
            className={`flex items-center gap-2.5 text-sm font-medium transition-colors disabled:opacity-45 ${
              step === item.num ? 'text-accent-token' : 'text-muted-token hover:text-primary-token'
            }`}
          >
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-md font-mono text-xs ${
                step === item.num
                  ? 'bg-accent-soft text-accent-token'
                  : step > item.num
                  ? 'bg-[#22C55E]/15 text-[#22C55E]'
                  : 'surface-elevated text-muted-token'
              }`}
            >
              {item.num}
            </span>
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-sm text-red-700 dark:text-[#FCA5A5]">
          {error}
        </div>
      )}

      {/* Step 1: Select or Upload */}
      {step === 1 && (
        <div className="space-y-6">
          <div className="flex w-fit gap-1 rounded-lg surface-elevated p-1">
            <button
              type="button"
              onClick={() => setSourceType('sample')}
              className={`rounded-md px-4 py-2 text-xs font-medium transition-colors ${
                sourceType === 'sample'
                  ? 'surface-card text-primary-token shadow-sm'
                  : 'text-muted-token hover:text-primary-token'
              }`}
            >
              Sample Pairs (Demo Mode)
            </button>
            <button
              type="button"
              onClick={() => setSourceType('upload')}
              className={`rounded-md px-4 py-2 text-xs font-medium transition-colors ${
                sourceType === 'upload'
                  ? 'surface-card text-primary-token shadow-sm'
                  : 'text-muted-token hover:text-primary-token'
              }`}
            >
              Upload Custom Imagery
            </button>
          </div>

          {sourceType === 'sample' ? (
            <div className="grid gap-5 lg:grid-cols-2">
              {samples.map((sample) => {
                const selected = selectedSampleId === sample.id;
                return (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handleSelectSample(sample)}
                    className={`surface-card flex flex-col overflow-hidden rounded-xl text-left transition-all ${
                      selected ? 'ring-2 ring-[#36D6F5]' : 'hover:border-hairline-strong'
                    }`}
                  >
                    <div className="grid grid-cols-2 gap-px bg-[#080E1B]">
                      <div className="relative aspect-[4/3] overflow-hidden">
                        <SafeImage
                          src={sample.preImageUrl}
                          alt={`${sample.title} pre-disaster`}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute bottom-2 left-2 rounded bg-black/70 px-2 py-0.5 text-[10px] font-medium text-[#F8FAFC]">
                          Pre-Disaster
                        </span>
                      </div>
                      <div className="relative aspect-[4/3] overflow-hidden">
                        <SafeImage
                          src={sample.postImageUrl}
                          alt={`${sample.title} post-disaster`}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute bottom-2 left-2 rounded bg-black/70 px-2 py-0.5 text-[10px] font-medium text-[#F8FAFC]">
                          Post-Disaster
                        </span>
                      </div>
                    </div>
                    <div className="p-5">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="font-display text-base font-semibold text-primary-token">
                          {sample.title}
                        </h3>
                        {selected && <CheckCircle2 className="h-4 w-4 shrink-0 text-accent-token" />}
                      </div>
                      <p className="mt-1 text-xs text-muted-token capitalize">
                        {sample.disasterType} · {sample.polygons.length} annotated regions · Pixel-coordinate only
                      </p>
                      <p className="mt-2.5 text-xs leading-relaxed text-secondary-token">
                        {sample.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {(['pre', 'post'] as const).map((which) => {
                const url = which === 'pre' ? preFileUrl : postFileUrl;
                const name = which === 'pre' ? preName : postName;
                return (
                  <label
                    key={which}
                    className="surface-card flex flex-col items-center justify-center rounded-xl border-dashed p-6 text-center cursor-pointer hover:border-[#36D6F5]/60 transition-colors"
                  >
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) => handleFileChange(which, e.target.files?.[0])}
                    />
                    {url ? (
                      <div className="w-full space-y-3">
                        <div className="aspect-[4/3] w-full overflow-hidden rounded-lg bg-[#080E1B]">
                          <img src={url} alt={`${which} preview`} className="h-full w-full object-cover" />
                        </div>
                        <p className="truncate text-xs font-medium text-primary-token">{name}</p>
                        <p className="text-[11px] text-accent-token">Click to replace image</p>
                      </div>
                    ) : (
                      <div className="py-10 flex flex-col items-center">
                        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-lg surface-elevated text-accent-token">
                          {which === 'pre' ? <ImagePlus className="h-6 w-6" /> : <Upload className="h-6 w-6" />}
                        </div>
                        <p className="font-display text-sm font-semibold text-primary-token">
                          {which === 'pre' ? 'Upload Pre-Disaster Image' : 'Upload Post-Disaster Image'}
                        </p>
                        <p className="mt-1 text-xs text-muted-token">
                          PNG, JPEG, or WebP · Max 9 MB per image
                        </p>
                      </div>
                    )}
                  </label>
                );
              })}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={!canAdvanceStep1}
              onClick={() => setStep(2)}
              className="btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
            >
              <span>Continue to Settings</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Configure & Execute */}
      {step === 2 && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="surface-card space-y-5 rounded-xl p-6 lg:col-span-7">
            <div>
              <label htmlFor="asm-title" className="mb-1.5 block text-xs font-medium text-secondary-token">
                Assessment Title
              </label>
              <input
                id="asm-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Harbor Sector Post-Event Review"
                className="w-full rounded-lg border border-hairline surface-canvas px-3.5 py-2.5 text-sm text-primary-token focus:border-[#36D6F5] focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="asm-sector" className="mb-1.5 block text-xs font-medium text-secondary-token">
                  Sector Label
                </label>
                <input
                  id="asm-sector"
                  type="text"
                  value={sectorName}
                  onChange={(e) => setSectorName(e.target.value)}
                  placeholder="Sector A (Pixel Coordinates)"
                  className="w-full rounded-lg border border-hairline surface-canvas px-3.5 py-2.5 text-sm text-primary-token focus:border-[#36D6F5] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="asm-type" className="mb-1.5 block text-xs font-medium text-secondary-token">
                  Disaster Category
                </label>
                <select
                  id="asm-type"
                  value={disasterType}
                  onChange={(e) => setDisasterType(e.target.value as DisasterType)}
                  className="w-full rounded-lg border border-hairline surface-canvas px-3.5 py-2.5 text-sm text-primary-token focus:border-[#36D6F5] focus:outline-none"
                >
                  <option value="flood">Flood</option>
                  <option value="storm">Wind / Storm</option>
                  <option value="earthquake">Earthquake</option>
                  <option value="wildfire">Wildfire</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <div>
              <span className="mb-2 block text-xs font-medium text-secondary-token">
                Analysis Engine Mode
              </span>
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setAnalysisMode('demo_sample')}
                  className={`rounded-lg border p-3.5 text-left transition-colors ${
                    analysisMode === 'demo_sample'
                      ? 'border-[#36D6F5] bg-accent-soft'
                      : 'border-hairline surface-elevated'
                  }`}
                >
                  <p className="text-sm font-semibold text-primary-token">Demo Sample Mode</p>
                  <p className="mt-1 text-xs text-muted-token">
                    Instant pre-labeled synthetic annotations. Clearly marked as non-production sample output.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setAnalysisMode('gemini_vision')}
                  className={`rounded-lg border p-3.5 text-left transition-colors ${
                    analysisMode === 'gemini_vision'
                      ? 'border-[#36D6F5] bg-accent-soft'
                      : 'border-hairline surface-elevated'
                  }`}
                >
                  <p className="text-sm font-semibold text-primary-token">
                    Gemini Vision Analysis
                  </p>
                  <p className="mt-1 text-xs text-muted-token">
                    {health?.aiModelStatus.geminiVisionConfigured
                      ? 'Server-side multimodal image comparison returning preliminary bounding boxes.'
                      : 'Requires GEMINI_API_KEY configured on the server.'}
                  </p>
                </button>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label htmlFor="conf-slider" className="font-medium text-secondary-token">
                  Default Display Confidence Threshold
                </label>
                <span className="font-mono text-primary-token tabular-nums">
                  {Math.round(confidenceThreshold * 100)}%
                </span>
              </div>
              <input
                id="conf-slider"
                type="range"
                min={0.3}
                max={0.95}
                step={0.05}
                value={confidenceThreshold}
                onChange={(e) => setConfidenceThreshold(Number(e.target.value))}
                className="w-full accent-[#36D6F5]"
              />
            </div>

            <div>
              <label htmlFor="asm-notes" className="mb-1.5 block text-xs font-medium text-secondary-token">
                Coordinator Notes (optional)
              </label>
              <textarea
                id="asm-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Context on acquisition source, weather visibility, or areas requiring priority inspection."
                className="w-full rounded-lg border border-hairline surface-canvas px-3.5 py-2.5 text-sm text-primary-token focus:border-[#36D6F5] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-lg border border-hairline px-4 py-2 text-sm font-medium text-secondary-token hover:surface-elevated"
              >
                Back
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleRunAnalysis()}
                className="btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Running Analysis...</span>
                  </>
                ) : (
                  <>
                    <ScanSearch className="h-4 w-4" />
                    <span>Run Analysis</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="surface-card space-y-4 rounded-xl p-5 lg:col-span-5 h-fit">
            <h3 className="font-display text-sm font-semibold text-primary-token">Selected Pair Preview</h3>
            <div className="grid grid-cols-2 gap-2">
              <div className="aspect-[4/3] overflow-hidden rounded-lg bg-[#080E1B]">
                <SafeImage src={activePreUrl} alt="Pre-disaster preview" className="h-full w-full object-cover" />
              </div>
              <div className="aspect-[4/3] overflow-hidden rounded-lg bg-[#080E1B]">
                <SafeImage src={activePostUrl} alt="Post-disaster preview" className="h-full w-full object-cover" />
              </div>
            </div>
            <p className="text-xs leading-relaxed text-muted-token">
              PyTorch Siamese ResNet34 U-Net weights are currently unloaded. Demo Sample Mode uses
              verified synthetic pixel annotations; Gemini Vision performs experimental server-side
              visual comparison.
            </p>
            <DisclaimerBanner compact />
          </div>
        </div>
      )}

      {/* Step 3: Summary */}
      {step === 3 && created && (
        <div className="surface-card space-y-6 rounded-xl p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#22C55E]/15 text-[#22C55E]">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-semibold text-primary-token">
                  {created.title}
                </h2>
                <p className="text-xs text-muted-token">
                  {created.isDemoData ? 'Demo Sample Mode' : 'Gemini Vision (Experimental)'} · Saved to database
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate(`/analysis/${created.id}`)}
              className="btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold"
            >
              <span>Open in Satellite Workspace</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div className="surface-elevated rounded-lg p-4">
              <p className="text-xs text-muted-token">Total Detected</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-primary-token">
                {created.summary.totalBuildings}
              </p>
            </div>
            <div className="surface-elevated rounded-lg p-4">
              <p className="text-xs text-muted-token">Destroyed</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#EF4444]">
                {created.summary.destroyed}
              </p>
            </div>
            <div className="surface-elevated rounded-lg p-4">
              <p className="text-xs text-muted-token">Major Damage</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#F97316]">
                {created.summary.majorDamage}
              </p>
            </div>
            <div className="surface-elevated rounded-lg p-4">
              <p className="text-xs text-muted-token">Mean Confidence</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-primary-token">
                {Math.round(created.summary.meanConfidence * 100)}%
              </p>
            </div>
          </div>

          <DisclaimerBanner compact />
        </div>
      )}
    </div>
  );
}
