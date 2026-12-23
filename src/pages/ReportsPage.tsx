import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, FileJson, FileSpreadsheet, FileText, Image as ImageIcon, Printer } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { api, ApiError } from '../services/api';
import type { Assessment } from '../types/domain';
import { DAMAGE_META, GROUND_VERIFICATION_DISCLAIMER } from '../types/domain';
import { DisclaimerBanner, PageHeader, SafeImage, SkeletonBlock } from '../components/ui/Common';

export function ReportsPage() {
  const [searchParams] = useSearchParams();
  const { notify } = useToast();

  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void api
      .getAssessments()
      .then((res) => {
        if (!active) return;
        setAssessments(res.assessments);
        const paramId = searchParams.get('id');
        const initial =
          (paramId && res.assessments.find((a) => a.id === paramId)?.id) ||
          res.assessments[0]?.id ||
          '';
        setSelectedId(initial);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [searchParams]);

  const selected = useMemo(
    () => assessments.find((a) => a.id === selectedId) ?? null,
    [assessments, selectedId]
  );

  const handleServerExport = async (format: 'json' | 'csv' | 'geojson') => {
    if (!selected) return;
    setExporting(format);
    try {
      await api.downloadReport(selected.id, format);
      notify('Export ready', `Downloaded ${format.toUpperCase()} report for ${selected.title}.`, 'success');
    } catch (err) {
      notify('Export failed', err instanceof ApiError ? err.message : 'Try again.', 'error');
    } finally {
      setExporting(null);
    }
  };

  const handlePngSnapshot = async () => {
    if (!selected) return;
    setExporting('png');
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = selected.postImageUrl;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to load post-disaster image for PNG export.'));
      });

      const canvas = document.createElement('canvas');
      const w = 1200;
      const h = 900;
      canvas.width = w;
      canvas.height = h + 96;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable.');

      ctx.fillStyle = '#080E1B';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, w, h);

      // Draw polygon overlays
      selected.polygons.forEach((p) => {
        const meta = DAMAGE_META[p.damageClass];
        ctx.beginPath();
        p.points.forEach(([x, y], idx) => {
          const px = (x / 1000) * w;
          const py = (y / 1000) * h;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fillStyle = meta.fillRgba;
        ctx.fill();
        ctx.strokeStyle = meta.color;
        ctx.lineWidth = 3;
        ctx.stroke();
      });

      // Footer strip
      ctx.fillStyle = '#101A2B';
      ctx.fillRect(0, h, w, 96);
      ctx.fillStyle = '#F8FAFC';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(`SiteScan-AI — ${selected.title}`, 24, h + 34);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '13px sans-serif';
      ctx.fillText(
        `${selected.isDemoData ? 'Demo Mode Sample' : 'Gemini Vision (Experimental)'} | Total: ${selected.summary.totalBuildings} | Destroyed: ${selected.summary.destroyed} | Major: ${selected.summary.majorDamage} | Pixel coordinates only`,
        24,
        h + 58
      );
      ctx.fillStyle = '#F97316';
      ctx.font = '12px sans-serif';
      ctx.fillText(GROUND_VERIFICATION_DISCLAIMER.slice(0, 128), 24, h + 80);

      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `sitescan-${selected.id}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      notify('Snapshot saved', 'Annotated PNG downloaded.', 'success');
    } catch (err) {
      notify('PNG export failed', err instanceof Error ? err.message : 'Try again.', 'error');
    } finally {
      setExporting(null);
    }
  };

  if (loading) {
    return <SkeletonBlock className="h-[460px] w-full" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Exports"
        description="Generate transparent, reproducible assessment packages directly from persisted database records."
        actions={
          <select
            aria-label="Select assessment to export"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="no-print rounded-lg border border-hairline surface-card px-3 py-2 text-xs font-medium text-primary-token max-w-[280px]"
          >
            {assessments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title}
              </option>
            ))}
          </select>
        }
      />

      {!selected ? (
        <div className="surface-card rounded-xl p-10 text-center text-sm text-muted-token">
          Create an assessment before exporting reports.
        </div>
      ) : (
        <>
          {/* Export Action Cards */}
          <div className="no-print grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <button
              type="button"
              disabled={exporting !== null}
              onClick={() => void handlePngSnapshot()}
              className="surface-card flex flex-col items-start rounded-xl p-4 text-left hover:border-[#36D6F5]/60 transition-colors disabled:opacity-60"
            >
              <ImageIcon className="h-5 w-5 text-accent-token" />
              <span className="mt-3 text-sm font-semibold text-primary-token">PNG Overlay</span>
              <span className="mt-1 text-xs text-muted-token">Annotated canvas snapshot</span>
            </button>

            <button
              type="button"
              disabled={exporting !== null}
              onClick={() => void handleServerExport('csv')}
              className="surface-card flex flex-col items-start rounded-xl p-4 text-left hover:border-[#36D6F5]/60 transition-colors disabled:opacity-60"
            >
              <FileSpreadsheet className="h-5 w-5 text-[#22C55E]" />
              <span className="mt-3 text-sm font-semibold text-primary-token">CSV Table</span>
              <span className="mt-1 text-xs text-muted-token">Building-level records</span>
            </button>

            <button
              type="button"
              disabled={exporting !== null}
              onClick={() => void handleServerExport('geojson')}
              className="surface-card flex flex-col items-start rounded-xl p-4 text-left hover:border-[#36D6F5]/60 transition-colors disabled:opacity-60"
            >
              <Download className="h-5 w-5 text-[#648CFF]" />
              <span className="mt-3 text-sm font-semibold text-primary-token">GeoJSON</span>
              <span className="mt-1 text-xs text-muted-token">Pixel-space polygons</span>
            </button>

            <button
              type="button"
              disabled={exporting !== null}
              onClick={() => void handleServerExport('json')}
              className="surface-card flex flex-col items-start rounded-xl p-4 text-left hover:border-[#36D6F5]/60 transition-colors disabled:opacity-60"
            >
              <FileJson className="h-5 w-5 text-[#EAB308]" />
              <span className="mt-3 text-sm font-semibold text-primary-token">JSON Package</span>
              <span className="mt-1 text-xs text-muted-token">Full metrics & zones</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="surface-card flex flex-col items-start rounded-xl p-4 text-left hover:border-[#36D6F5]/60 transition-colors"
            >
              <Printer className="h-5 w-5 text-[#F97316]" />
              <span className="mt-3 text-sm font-semibold text-primary-token">Printable PDF</span>
              <span className="mt-1 text-xs text-muted-token">Browser print layout</span>
            </button>
          </div>

          {/* Printable Preview Sheet */}
          <article className="surface-card rounded-xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col gap-2 border-b border-hairline pb-5 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-xs font-medium text-accent-token">
                  SiteScan-AI Assessment Report
                </p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-primary-token">
                  {selected.title}
                </h2>
                <p className="mt-1 text-xs text-muted-token tabular-nums">
                  {selected.sectorName} · {selected.disasterType} · Generated{' '}
                  {new Date().toLocaleDateString()} ·{' '}
                  {selected.isDemoData ? 'Demo Sample Mode' : 'Gemini Vision (Experimental)'}
                </p>
              </div>
              <FileText className="h-6 w-6 text-muted-token hidden sm:block" />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-token">Pre-Disaster Frame</p>
                <div className="aspect-[4/3] overflow-hidden rounded-lg bg-[#080E1B]">
                  <SafeImage
                    src={selected.preImageUrl}
                    alt="Pre-disaster frame"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-token">Post-Disaster Frame</p>
                <div className="aspect-[4/3] overflow-hidden rounded-lg bg-[#080E1B]">
                  <SafeImage
                    src={selected.postImageUrl}
                    alt="Post-disaster frame"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-4 grid-cols-2 sm:grid-cols-5">
              {[
                { label: 'Total Regions', value: selected.summary.totalBuildings },
                { label: 'No Damage', value: selected.summary.noDamage },
                { label: 'Minor', value: selected.summary.minorDamage },
                { label: 'Major', value: selected.summary.majorDamage },
                { label: 'Destroyed', value: selected.summary.destroyed },
              ].map((stat) => (
                <div key={stat.label} className="surface-elevated rounded-lg p-3.5">
                  <p className="text-[11px] text-muted-token">{stat.label}</p>
                  <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-primary-token">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>

            <div>
              <h3 className="mb-2 text-sm font-semibold text-primary-token">Building-Level Results</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-hairline text-muted-token">
                    <tr>
                      <th className="py-2 pr-3">Label</th>
                      <th className="py-2 pr-3">Zone</th>
                      <th className="py-2 pr-3">Damage Class</th>
                      <th className="py-2 pr-3 text-right">Confidence</th>
                      <th className="py-2">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {selected.polygons.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2 pr-3 font-medium text-primary-token">{p.label}</td>
                        <td className="py-2 pr-3 text-muted-token">{p.zoneName}</td>
                        <td className={`py-2 pr-3 font-medium ${DAMAGE_META[p.damageClass].textClass}`}>
                          {DAMAGE_META[p.damageClass].label}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono tabular-nums text-primary-token">
                          {Math.round(p.confidence * 100)}%
                        </td>
                        <td className="py-2 text-muted-token">{p.estimatedImpactNote}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <DisclaimerBanner compact />
          </article>
        </>
      )}
    </div>
  );
}
