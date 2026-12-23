import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  FileBarChart2,
  Flag,
  FolderPlus,
  Maximize2,
  RotateCcw,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import type { Assessment, BuildingPolygon, DamageClass } from '../types/domain';
import { DAMAGE_META } from '../types/domain';
import { DisclaimerBanner, EmptyState, PageHeader, SafeImage, SkeletonBlock } from '../components/ui/Common';

type ViewMode = 'swipe' | 'side_by_side' | 'overlay' | 'pre' | 'post';

const DAMAGE_ORDER: DamageClass[] = ['no_damage', 'minor_damage', 'major_damage', 'destroyed'];

export function DamageAnalysisPage() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { notify } = useToast();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [selectedAssessment, setSelectedAssessment] = useState<Assessment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>('swipe');
  const [swipePercent, setSwipePercent] = useState(50);
  const [overlayOpacity, setOverlayOpacity] = useState(0.62);
  const [showPolygons, setShowPolygons] = useState(true);
  const [severityFilter, setSeverityFilter] = useState<DamageClass | 'all'>('all');
  const [minConfidence, setMinConfidence] = useState(0);
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>(null);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragStateRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        const res = await api.getAssessments();
        if (!active) return;
        setAssessments(res.assessments);
        if (res.assessments.length === 0) {
          setSelectedAssessment(null);
          return;
        }
        const match = id
          ? res.assessments.find((a) => a.id === id) ?? res.assessments[0]
          : res.assessments[0];
        setSelectedAssessment(match);
        setSelectedBuildingId(match.polygons[0]?.id ?? null);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load assessments.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [id]);

  const filteredPolygons = useMemo(() => {
    if (!selectedAssessment) return [];
    return selectedAssessment.polygons.filter((p) => {
      if (severityFilter !== 'all' && p.damageClass !== severityFilter) return false;
      if (p.confidence < minConfidence) return false;
      return true;
    });
  }, [minConfidence, selectedAssessment, severityFilter]);

  const selectedBuilding: BuildingPolygon | null = useMemo(() => {
    if (!selectedAssessment || !selectedBuildingId) return null;
    return selectedAssessment.polygons.find((p) => p.id === selectedBuildingId) ?? null;
  }, [selectedAssessment, selectedBuildingId]);

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (zoom <= 1) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragStateRef.current.active) return;
    setPan({
      x: dragStateRef.current.origX + (e.clientX - dragStateRef.current.startX),
      y: dragStateRef.current.origY + (e.clientY - dragStateRef.current.startY),
    });
  };

  const handlePointerUp = () => {
    dragStateRef.current.active = false;
  };

  const handleStatusUpdate = async (status: BuildingPolygon['verificationStatus']) => {
    if (!selectedAssessment || !selectedBuilding) return;
    try {
      const res = await api.updateBuildingStatus(selectedAssessment.id, selectedBuilding.id, status);
      setSelectedAssessment(res.assessment);
      setAssessments((prev) =>
        prev.map((a) => (a.id === res.assessment.id ? res.assessment : a))
      );
      notify('Status saved', `${selectedBuilding.label} updated.`, 'success');
    } catch (err) {
      notify('Update failed', err instanceof Error ? err.message : 'Try again.', 'error');
    }
  };

  const canDeleteSelected = Boolean(
    selectedAssessment && (user?.role === 'admin' || selectedAssessment.createdBy === user?.id)
  );

  const handleDeleteAssessment = async () => {
    if (!selectedAssessment) return;
    try {
      await api.deleteAssessment(selectedAssessment.id);
      const remaining = assessments.filter((a) => a.id !== selectedAssessment.id);
      setAssessments(remaining);
      setConfirmDelete(false);
      notify('Assessment removed', `${selectedAssessment.title} was deleted.`, 'info');
      if (remaining[0]) {
        navigate(`/analysis/${remaining[0].id}`, { replace: true });
      } else {
        setSelectedAssessment(null);
        navigate('/analysis', { replace: true });
      }
    } catch (err) {
      notify('Delete failed', err instanceof Error ? err.message : 'Try again.', 'error');
    }
  };

  const renderPolygonOverlay = (polygons: BuildingPolygon[]) => (
    <svg
      viewBox="0 0 1000 1000"
      preserveAspectRatio="none"
      className="absolute inset-0 h-full w-full pointer-events-none"
      aria-label="Building damage polygon overlays"
    >
      {polygons.map((poly) => {
        const meta = DAMAGE_META[poly.damageClass];
        const isSelected = poly.id === selectedBuildingId;
        const pts = poly.points.map(([x, y]) => `${x},${y}`).join(' ');
        return (
          <g key={poly.id} className="pointer-events-auto cursor-pointer" onClick={(e) => {
            e.stopPropagation();
            setSelectedBuildingId(poly.id);
          }}>
            <polygon
              points={pts}
              fill={meta.fillRgba}
              stroke={isSelected ? '#36D6F5' : meta.color}
              strokeWidth={isSelected ? 6 : 3}
              strokeLinejoin="round"
            />
          </g>
        );
      })}
    </svg>
  );

  if (loading) {
    return (
      <div className="space-y-4">
        <SkeletonBlock className="h-16 w-full" />
        <SkeletonBlock className="h-[520px] w-full" />
      </div>
    );
  }

  if (error || !selectedAssessment) {
    return (
      <div className="space-y-6">
        <PageHeader title="Damage Analysis Workspace" />
        <EmptyState
          icon={<FolderPlus className="h-5 w-5" />}
          title={error ? 'Unable to load workspace' : 'No assessments available'}
          description={error || 'Run your first satellite image comparison to open the workspace.'}
          action={
            <button
              type="button"
              onClick={() => navigate('/assessments/new')}
              className="btn-primary rounded-lg px-4 py-2 text-sm font-semibold"
            >
              New Assessment
            </button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Damage Analysis Workspace"
        description={`${selectedAssessment.isDemoData ? 'Demo Mode · Synthetic sample pair' : 'Gemini Vision (Experimental)'} · Normalized pixel-coordinate polygons (no fake latitude/longitude)`}
        actions={
          <>
            <select
              aria-label="Select assessment"
              value={selectedAssessment.id}
              onChange={(e) => navigate(`/analysis/${e.target.value}`)}
              className="rounded-lg border border-hairline surface-card px-3 py-2 text-xs font-medium text-primary-token max-w-[260px]"
            >
              {assessments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => navigate(`/reports?id=${selectedAssessment.id}`)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-hairline surface-card px-3.5 py-2 text-xs font-medium text-primary-token hover:surface-elevated whitespace-nowrap"
            >
              <FileBarChart2 className="h-3.5 w-3.5" />
              <span>Export</span>
            </button>
            {canDeleteSelected && !confirmDelete && (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-hairline surface-card px-3 py-2 text-xs font-medium text-muted-token hover:border-[#EF4444]/50 hover:text-[#EF4444] whitespace-nowrap"
                aria-label="Delete assessment"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            )}
            {canDeleteSelected && confirmDelete && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleDeleteAssessment()}
                  className="rounded-lg bg-[#EF4444] px-3 py-2 text-xs font-semibold text-white whitespace-nowrap"
                >
                  Confirm Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-lg border border-hairline px-2.5 py-2 text-xs text-muted-token hover:text-primary-token whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            )}
          </>
        }
      />

      {/* Toolbar */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3">
        {/* View mode segmented buttons */}
        <div className="flex flex-wrap items-center gap-1 rounded-lg surface-elevated p-1">
          {[
            { id: 'swipe', label: 'Swipe' },
            { id: 'side_by_side', label: 'Side-by-Side' },
            { id: 'overlay', label: 'Overlay' },
            { id: 'pre', label: 'Pre-Disaster' },
            { id: 'post', label: 'Post-Disaster' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setViewMode(m.id as ViewMode)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === m.id
                  ? 'surface-card text-accent-token shadow-sm'
                  : 'text-muted-token hover:text-primary-token'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Zoom / Overlay toggles */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPolygons((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              showPolygons
                ? 'border-[#36D6F5]/40 bg-accent-soft text-accent-token'
                : 'border-hairline text-muted-token hover:text-primary-token'
            }`}
          >
            {showPolygons ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span>Polygons ({filteredPolygons.length})</span>
          </button>

          <div className="flex items-center gap-1 rounded-lg border border-hairline px-1.5 py-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
              className="rounded p-1 text-muted-token hover:surface-elevated hover:text-primary-token"
              aria-label="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[44px] text-center font-mono text-[11px] tabular-nums text-primary-token">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
              className="rounded p-1 text-muted-token hover:surface-elevated hover:text-primary-token"
              aria-label="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              className="rounded p-1 text-muted-token hover:surface-elevated hover:text-primary-token"
              aria-label="Reset zoom and pan"
              title="Reset view"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid gap-5 xl:grid-cols-12">
        <div className="space-y-3 xl:col-span-8">
          {/* Interactive Viewer Frame */}
          <div className="surface-card overflow-hidden rounded-xl bg-[#080E1B]">
            {viewMode === 'side_by_side' ? (
              <div className="grid grid-cols-1 gap-px bg-[#080E1B] md:grid-cols-2">
                <div className="relative aspect-[4/3] overflow-hidden bg-[#080E1B]">
                  <SafeImage
                    src={selectedAssessment.preImageUrl}
                    alt="Pre-disaster satellite frame"
                    className="h-full w-full object-fill select-none"
                  />
                  <span className="absolute top-3 left-3 rounded bg-black/75 px-2.5 py-1 text-[11px] font-medium text-[#F8FAFC]">
                    Pre-Disaster
                  </span>
                </div>
                <div className="relative aspect-[4/3] overflow-hidden bg-[#080E1B]">
                  <SafeImage
                    src={selectedAssessment.postImageUrl}
                    alt="Post-disaster satellite frame"
                    className="h-full w-full object-fill select-none"
                  />
                  {showPolygons && renderPolygonOverlay(filteredPolygons)}
                  <span className="absolute top-3 left-3 rounded bg-black/75 px-2.5 py-1 text-[11px] font-medium text-[#F8FAFC]">
                    Post-Disaster + Polygons
                  </span>
                </div>
              </div>
            ) : (
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className={`relative aspect-[4/3] w-full overflow-hidden bg-[#080E1B] select-none ${
                  zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
                }`}
              >
                <div
                  className="relative h-full w-full transition-transform duration-75"
                  style={{
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                    transformOrigin: 'center center',
                  }}
                >
                  {viewMode === 'pre' && (
                    <SafeImage
                      src={selectedAssessment.preImageUrl}
                      alt="Pre-disaster satellite frame"
                      className="h-full w-full object-fill pointer-events-none"
                    />
                  )}

                  {viewMode === 'post' && (
                    <>
                      <SafeImage
                        src={selectedAssessment.postImageUrl}
                        alt="Post-disaster satellite frame"
                        className="h-full w-full object-fill pointer-events-none"
                      />
                      {showPolygons && renderPolygonOverlay(filteredPolygons)}
                    </>
                  )}

                  {viewMode === 'overlay' && (
                    <>
                      <SafeImage
                        src={selectedAssessment.preImageUrl}
                        alt="Pre-disaster base frame"
                        className="absolute inset-0 h-full w-full object-fill pointer-events-none"
                      />
                      <img
                        src={selectedAssessment.postImageUrl}
                        alt="Post-disaster overlay frame"
                        referrerPolicy="no-referrer"
                        style={{ opacity: overlayOpacity }}
                        className="absolute inset-0 h-full w-full object-fill pointer-events-none"
                      />
                      {showPolygons && renderPolygonOverlay(filteredPolygons)}
                    </>
                  )}

                  {viewMode === 'swipe' && (
                    <>
                      {/* Bottom: Post-disaster + polygons */}
                      <SafeImage
                        src={selectedAssessment.postImageUrl}
                        alt="Post-disaster satellite image"
                        className="absolute inset-0 h-full w-full object-fill pointer-events-none"
                      />
                      {showPolygons && renderPolygonOverlay(filteredPolygons)}

                      {/* Top clipped: Pre-disaster */}
                      <div
                        className="absolute inset-0 overflow-hidden pointer-events-none"
                        style={{ clipPath: `inset(0 ${100 - swipePercent}% 0 0)` }}
                      >
                        <SafeImage
                          src={selectedAssessment.preImageUrl}
                          alt="Pre-disaster satellite image"
                          className="h-full w-full object-fill"
                        />
                      </div>

                      {/* Divider rule */}
                      <div
                        className="absolute inset-y-0 w-[2px] bg-[#36D6F5] pointer-events-none"
                        style={{ left: `${swipePercent}%` }}
                      />
                    </>
                  )}
                </div>

                {/* Corner labels */}
                {viewMode === 'swipe' && (
                  <>
                    <span className="pointer-events-none absolute top-3 left-3 rounded bg-black/75 px-2.5 py-1 text-[11px] font-medium text-[#F8FAFC]">
                      Pre-Disaster
                    </span>
                    <span className="pointer-events-none absolute top-3 right-3 rounded bg-black/75 px-2.5 py-1 text-[11px] font-medium text-[#F8FAFC]">
                      Post-Disaster
                    </span>
                  </>
                )}
                {zoom > 1 && (
                  <span className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded bg-black/75 px-2.5 py-1 text-[11px] text-[#CBD5E1]">
                    <Maximize2 className="h-3 w-3" />
                    Drag to pan
                  </span>
                )}
              </div>
            )}

            {/* Comparison Control Footer */}
            {(viewMode === 'swipe' || viewMode === 'overlay') && (
              <div className="flex items-center gap-4 border-t border-hairline surface-secondary px-4 py-3">
                <span className="text-xs font-medium text-muted-token whitespace-nowrap">
                  {viewMode === 'swipe' ? 'Swipe Split Position' : 'Post-Disaster Opacity'}
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={viewMode === 'swipe' ? swipePercent : Math.round(overlayOpacity * 100)}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (viewMode === 'swipe') setSwipePercent(val);
                    else setOverlayOpacity(val / 100);
                  }}
                  aria-label={viewMode === 'swipe' ? 'Swipe comparison position' : 'Overlay opacity'}
                  className="w-full accent-[#36D6F5]"
                />
                <span className="w-10 text-right font-mono text-xs tabular-nums text-primary-token">
                  {viewMode === 'swipe' ? `${swipePercent}%` : `${Math.round(overlayOpacity * 100)}%`}
                </span>
              </div>
            )}
          </div>

          {/* Severity Filters + Legend */}
          <div className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-xl px-4 py-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSeverityFilter('all')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  severityFilter === 'all'
                    ? 'bg-accent-soft text-accent-token'
                    : 'text-muted-token hover:surface-elevated'
                }`}
              >
                All ({selectedAssessment.polygons.length})
              </button>
              {DAMAGE_ORDER.map((cls) => {
                const count = selectedAssessment.polygons.filter((p) => p.damageClass === cls).length;
                const meta = DAMAGE_META[cls];
                return (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => setSeverityFilter(cls)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      severityFilter === cls
                        ? `${meta.bgClass} ${meta.textClass}`
                        : 'text-muted-token hover:surface-elevated'
                    }`}
                  >
                    <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: meta.color }} />
                    <span>
                      {meta.shortLabel} ({count})
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-muted-token">Min Confidence</span>
              <input
                type="range"
                min={0}
                max={0.95}
                step={0.05}
                value={minConfidence}
                onChange={(e) => setMinConfidence(Number(e.target.value))}
                className="w-24 accent-[#36D6F5]"
                aria-label="Minimum confidence filter"
              />
              <span className="w-9 text-right font-mono tabular-nums text-primary-token">
                {Math.round(minConfidence * 100)}%
              </span>
            </div>
          </div>
        </div>

        {/* Right Building Details Inspector */}
        <div className="space-y-4 xl:col-span-4">
          <div className="surface-card rounded-xl p-5">
            <h2 className="font-display text-base font-semibold text-primary-token">
              Building Inspector
            </h2>
            <p className="mt-0.5 text-xs text-muted-token">
              Click any highlighted region in the satellite frame
            </p>

            {selectedBuilding ? (
              <div className="mt-4 space-y-4">
                <div className="border-b border-hairline pb-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg font-semibold text-primary-token">
                        {selectedBuilding.label}
                      </h3>
                      <p className="text-xs text-muted-token">{selectedBuilding.zoneName}</p>
                    </div>
                    <span
                      className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                        DAMAGE_META[selectedBuilding.damageClass].bgClass
                      } ${DAMAGE_META[selectedBuilding.damageClass].textClass}`}
                    >
                      {DAMAGE_META[selectedBuilding.damageClass].label}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-token">Estimated Confidence</span>
                    <span className="font-mono font-medium tabular-nums text-primary-token">
                      {Math.round(selectedBuilding.confidence * 100)}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full surface-elevated">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.round(selectedBuilding.confidence * 100)}%`,
                        backgroundColor: DAMAGE_META[selectedBuilding.damageClass].color,
                      }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="surface-elevated rounded-lg p-3">
                    <p className="text-muted-token">Footprint Area</p>
                    <p className="mt-1 font-mono font-medium tabular-nums text-primary-token">
                      {selectedBuilding.footprintAreaPx.toLocaleString()} px²
                    </p>
                  </div>
                  <div className="surface-elevated rounded-lg p-3">
                    <p className="text-muted-token">Coordinate Space</p>
                    <p className="mt-1 font-mono font-medium text-primary-token">Pixel 0–1000</p>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-muted-token">Observation Note</p>
                  <p className="mt-1 text-sm leading-relaxed text-secondary-token">
                    {selectedBuilding.estimatedImpactNote}
                  </p>
                </div>

                <div className="border-t border-hairline pt-4">
                  <p className="mb-2 text-xs font-medium text-muted-token">
                    Human Review Status
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'preliminary', label: 'Preliminary' },
                        { id: 'flagged_for_ground_check', label: 'Flag Check' },
                        { id: 'reviewed', label: 'Reviewed' },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => void handleStatusUpdate(st.id)}
                        className={`rounded-md border px-2 py-1.5 text-[11px] font-medium transition-colors ${
                          selectedBuilding.verificationStatus === st.id
                            ? 'border-[#36D6F5] bg-accent-soft text-accent-token'
                            : 'border-hairline text-muted-token hover:text-primary-token'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-6 flex flex-col items-center py-6 text-center text-muted-token">
                <Flag className="mb-2 h-5 w-5 opacity-60" />
                <p className="text-sm">No building selected</p>
              </div>
            )}
          </div>

          {/* Scrollable Region List */}
          <div className="surface-card rounded-xl p-4">
            <h3 className="mb-2.5 text-xs font-semibold text-primary-token">
              Detected Regions ({filteredPolygons.length})
            </h3>
            <div className="max-h-60 space-y-1 overflow-y-auto pr-1">
              {filteredPolygons.map((p) => {
                const meta = DAMAGE_META[p.damageClass];
                const active = p.id === selectedBuildingId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedBuildingId(p.id)}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                      active ? 'bg-accent-soft text-accent-token' : 'hover:surface-elevated text-secondary-token'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-sm"
                        style={{ backgroundColor: meta.color }}
                      />
                      <span className="truncate font-medium text-primary-token">{p.label}</span>
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-muted-token">
                      {Math.round(p.confidence * 100)}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <DisclaimerBanner compact />
    </div>
  );
}
