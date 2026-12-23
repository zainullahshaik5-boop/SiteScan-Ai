import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ArrowRight, FolderPlus, Layers } from 'lucide-react';
import { api } from '../services/api';
import type { Assessment, DamageClass } from '../types/domain';
import { DAMAGE_META } from '../types/domain';
import { DisclaimerBanner, EmptyState, PageHeader, SkeletonBlock } from '../components/ui/Common';

const MAP_WIDTH = 1000;
const MAP_HEIGHT = 750;

export function InteractiveMapPage() {
  const navigate = useNavigate();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const overlayRef = useRef<L.ImageOverlay | null>(null);

  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [basemapPhase, setBasemapPhase] = useState<'post' | 'pre'>('post');
  const [severityFilter, setSeverityFilter] = useState<DamageClass | 'all'>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void api
      .getAssessments()
      .then((res) => {
        if (!active) return;
        setAssessments(res.assessments);
        if (res.assessments[0]) setSelectedId(res.assessments[0].id);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selected = useMemo(
    () => assessments.find((a) => a.id === selectedId) ?? null,
    [assessments, selectedId]
  );

  // Initialize Leaflet CRS.Simple once container mounts
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, {
      crs: L.CRS.Simple,
      minZoom: -1,
      maxZoom: 3,
      zoomSnap: 0.25,
      attributionControl: false,
    });
    const bounds: L.LatLngBoundsExpression = [
      [0, 0],
      [MAP_HEIGHT, MAP_WIDTH],
    ];
    map.fitBounds(bounds);
    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      overlayRef.current = null;
    };
  }, [loading, selected]);

  // Sync image overlay and polygon vector layers
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group || !selected) return;

    const bounds: L.LatLngBoundsExpression = [
      [0, 0],
      [MAP_HEIGHT, MAP_WIDTH],
    ];

    if (overlayRef.current) {
      map.removeLayer(overlayRef.current);
      overlayRef.current = null;
    }

    const imageUrl = basemapPhase === 'post' ? selected.postImageUrl : selected.preImageUrl;
    overlayRef.current = L.imageOverlay(imageUrl, bounds).addTo(map);
    map.fitBounds(bounds);

    group.clearLayers();
    const visible = selected.polygons.filter(
      (p) => severityFilter === 'all' || p.damageClass === severityFilter
    );

    visible.forEach((poly) => {
      const meta = DAMAGE_META[poly.damageClass];
      // Convert normalized [0..1000, 0..1000] top-down coords to Leaflet CRS.Simple bottom-up [y, x]
      const latLngs: L.LatLngExpression[] = poly.points.map(([x, y]) => [
        MAP_HEIGHT - (y / 1000) * MAP_HEIGHT,
        (x / 1000) * MAP_WIDTH,
      ]);

      const polygon = L.polygon(latLngs, {
        color: meta.color,
        weight: 2,
        fillColor: meta.color,
        fillOpacity: 0.28,
      });

      const popupNode = document.createElement('div');
      popupNode.className = 'text-xs space-y-1 min-w-[160px]';
      const title = document.createElement('div');
      title.className = 'font-semibold';
      title.textContent = poly.label;
      const zone = document.createElement('div');
      zone.textContent = `${poly.zoneName} · ${meta.label}`;
      const conf = document.createElement('div');
      conf.textContent = `Confidence: ${Math.round(poly.confidence * 100)}%`;
      const note = document.createElement('div');
      note.style.opacity = '0.8';
      note.textContent = poly.estimatedImpactNote;
      popupNode.append(title, zone, conf, note);

      polygon.bindPopup(popupNode);
      polygon.addTo(group);
    });
  }, [basemapPhase, selected, severityFilter]);

  if (loading) {
    return <SkeletonBlock className="h-[580px] w-full" />;
  }

  if (!selected) {
    return (
      <div className="space-y-6">
        <PageHeader title="Interactive Map" />
        <EmptyState
          icon={<FolderPlus className="h-5 w-5" />}
          title="No spatial imagery loaded"
          description="Create an assessment to inspect pixel-coordinate building polygons on the interactive canvas."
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
        title="Interactive Spatial Map"
        description="Leaflet CRS.Simple pixel-coordinate projection — used honestly when imagery lacks embedded georeferencing (no fabricated lat/lng)."
        actions={
          <>
            <select
              aria-label="Select assessment"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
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
              onClick={() => navigate(`/analysis/${selected.id}`)}
              className="btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold"
            >
              <span>Compare Swipe View</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </>
        }
      />

      <div className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3">
        <div className="flex items-center gap-1 rounded-lg surface-elevated p-1">
          <button
            type="button"
            onClick={() => setBasemapPhase('post')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              basemapPhase === 'post'
                ? 'surface-card text-accent-token shadow-sm'
                : 'text-muted-token hover:text-primary-token'
            }`}
          >
            Post-Disaster Layer
          </button>
          <button
            type="button"
            onClick={() => setBasemapPhase('pre')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              basemapPhase === 'pre'
                ? 'surface-card text-accent-token shadow-sm'
                : 'text-muted-token hover:text-primary-token'
            }`}
          >
            Pre-Disaster Layer
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Layers className="h-3.5 w-3.5 text-muted-token mr-1" />
          <button
            type="button"
            onClick={() => setSeverityFilter('all')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium ${
              severityFilter === 'all'
                ? 'bg-accent-soft text-accent-token'
                : 'text-muted-token hover:surface-elevated'
            }`}
          >
            All Classes
          </button>
          {(['no_damage', 'minor_damage', 'major_damage', 'destroyed'] as DamageClass[]).map(
            (cls) => {
              const meta = DAMAGE_META[cls];
              return (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setSeverityFilter(cls)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                    severityFilter === cls
                      ? `${meta.bgClass} ${meta.textClass}`
                      : 'text-muted-token hover:surface-elevated'
                  }`}
                >
                  <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: meta.color }} />
                  <span>{meta.shortLabel}</span>
                </button>
              );
            }
          )}
        </div>
      </div>

      <div className="surface-card overflow-hidden rounded-xl">
        <div
          ref={mapContainerRef}
          className="h-[540px] w-full bg-[#080E1B]"
          aria-label="Interactive pixel-coordinate Leaflet map"
        />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline px-4 py-2.5 text-xs text-muted-token">
          <span>Coordinate Reference System: Non-geographic pixel plane (0–1000 × 0–750)</span>
          <span className="font-mono tabular-nums">
            {selected.polygons.length} total regions · {selected.isDemoData ? 'Demo Sample' : 'Vision Analysis'}
          </span>
        </div>
      </div>

      <DisclaimerBanner compact />
    </div>
  );
}
