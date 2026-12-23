import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Calculator, ShieldAlert } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../services/api';
import type { PriorityWeights, PriorityZone } from '../types/domain';
import { DisclaimerBanner, EmptyState, PageHeader, SkeletonBlock } from '../components/ui/Common';

export function PriorityZonesPage() {
  const navigate = useNavigate();
  const [zones, setZones] = useState<PriorityZone[]>([]);
  const [weights, setWeights] = useState<PriorityWeights | null>(null);
  const [formula, setFormula] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | PriorityZone['priorityTier']>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void api
      .getPriorityZones()
      .then((res) => {
        if (!active) return;
        setZones(res.zones);
        setWeights(res.weights);
        setFormula(res.formulaDescription);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = zones.filter((z) => tierFilter === 'all' || z.priorityTier === tierFilter);

  const tierColor = (tier: PriorityZone['priorityTier']) => {
    if (tier === 'Critical') return '#EF4444';
    if (tier === 'High') return '#F97316';
    if (tier === 'Moderate') return '#EAB308';
    return '#22C55E';
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <SkeletonBlock className="h-28 w-full" />
        <SkeletonBlock className="h-72 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Priority Zones"
        description="Preliminary emergency response prioritization ranked by weighted structural damage estimates and region density."
        actions={
          <button
            type="button"
            onClick={() => navigate('/settings')}
            className="rounded-lg border border-hairline surface-card px-3.5 py-2 text-xs font-medium text-primary-token hover:surface-elevated"
          >
            Configure Weights
          </button>
        }
      />

      {/* Transparent Formula Card */}
      <div className="surface-card rounded-xl p-5">
        <div className="flex items-start gap-3">
          <Calculator className="mt-0.5 h-4 w-4 shrink-0 text-accent-token" />
          <div className="min-w-0">
            <h2 className="font-display text-sm font-semibold text-primary-token">
              Transparent Prioritization Formula
            </h2>
            <p className="mt-1.5 font-mono text-xs leading-relaxed text-secondary-token break-words">
              {formula}
            </p>
            {weights && (
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-token tabular-nums">
                <span>Destroyed Weight: {weights.destroyed}</span>
                <span>Major Weight: {weights.majorDamage}</span>
                <span>Minor Weight: {weights.minorDamage}</span>
                <span>Density Factor: {weights.densityFactor}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Chart + Tier Filter */}
      <div className="surface-card rounded-xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-primary-token">
              Zone Severity Comparison
            </h2>
            <p className="text-xs text-muted-token">
              Higher scores indicate stronger preliminary need for ground verification
            </p>
          </div>
          <div className="flex flex-wrap gap-1 rounded-lg surface-elevated p-1">
            {(['all', 'Critical', 'High', 'Moderate', 'Low'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setTierFilter(tier)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  tierFilter === tier
                    ? 'surface-card text-primary-token shadow-sm'
                    : 'text-muted-token hover:text-primary-token'
                }`}
              >
                {tier === 'all' ? 'All Tiers' : tier}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<ShieldAlert className="h-5 w-5" />}
            title="No zones match this filter"
            description="Select another priority tier or create new assessments to populate sector rankings."
          />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={filtered.slice(0, 10)}
                margin={{ top: 8, right: 16, left: -12, bottom: 28 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
                <XAxis
                  dataKey="zoneName"
                  tick={{ fill: '#94A3B8', fontSize: 10 }}
                  angle={-20}
                  textAnchor="end"
                  interval={0}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis domain={[0, 100]} tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#101A2B',
                    border: '1px solid rgba(148,163,184,0.2)',
                    borderRadius: '8px',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="severityScore" name="Severity Score" radius={[4, 4, 0, 0]}>
                  {filtered.slice(0, 10).map((entry) => (
                    <Cell key={entry.id} fill={tierColor(entry.priorityTier)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Detailed Zone Table */}
      <div className="surface-card overflow-hidden rounded-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-hairline text-xs font-medium text-muted-token">
              <tr>
                <th className="px-5 py-3">Zone</th>
                <th className="px-4 py-3">Tier</th>
                <th className="px-4 py-3 text-right">Score</th>
                <th className="px-4 py-3 text-right">Destroyed</th>
                <th className="px-4 py-3 text-right">Major</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3">Calculation</th>
                <th className="px-5 py-3 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {filtered.map((z) => (
                <tr key={z.id} className="hover:surface-elevated transition-colors">
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-primary-token">{z.zoneName}</p>
                    <p className="text-xs text-muted-token truncate max-w-[200px]">
                      {z.assessmentTitle}
                    </p>
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className="text-xs font-semibold"
                      style={{ color: tierColor(z.priorityTier) }}
                    >
                      {z.priorityTier}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-primary-token">
                    {z.severityScore.toFixed(1)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#EF4444]">
                    {z.destroyed}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#F97316]">
                    {z.majorDamage}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums text-secondary-token">
                    {z.totalBuildings}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-[10px] text-muted-token max-w-[240px] truncate" title={z.formulaBreakdown}>
                    {z.formulaBreakdown}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => navigate(`/analysis/${z.assessmentId}`)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-accent-token hover:underline"
                    >
                      <span>Open</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <DisclaimerBanner compact />
    </div>
  );
}
