import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Building2,
  FolderPlus,
  Layers,
  ScanSearch,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import type { ActivityEvent, Assessment, PriorityZone } from '../types/domain';
import { DAMAGE_META } from '../types/domain';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { DisclaimerBanner, EmptyState, SafeImage, SkeletonBlock } from '../components/ui/Common';

const OVERVIEW_BANNER = '/src/assets/images/sat_overview_banner_1798002345469.jpg';

const staggerContainer = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.065,
    },
  },
};

const cardSlideUp = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.38, ease: [0.16, 1, 0.3, 1] as const },
  },
};

export function OverviewPage() {
  const { health } = useAuth();
  const navigate = useNavigate();
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [zones, setZones] = useState<PriorityZone[]>([]);
  const [activity, setActivity] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        const [aRes, zRes, actRes] = await Promise.all([
          api.getAssessments(),
          api.getPriorityZones(),
          api.getActivity(),
        ]);
        if (!active) return;
        setAssessments(aRes.assessments);
        setZones(zRes.zones);
        setActivity(actRes.activity);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load dashboard data.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const totals = useMemo(() => {
    const totalBuildings = assessments.reduce((s, a) => s + a.summary.totalBuildings, 0);
    const noDamage = assessments.reduce((s, a) => s + a.summary.noDamage, 0);
    const minorDamage = assessments.reduce((s, a) => s + a.summary.minorDamage, 0);
    const majorDamage = assessments.reduce((s, a) => s + a.summary.majorDamage, 0);
    const destroyed = assessments.reduce((s, a) => s + a.summary.destroyed, 0);
    const damaged = minorDamage + majorDamage + destroyed;
    const criticalZones = zones.filter((z) => z.priorityTier === 'Critical').length;
    return { totalBuildings, noDamage, minorDamage, majorDamage, destroyed, damaged, criticalZones };
  }, [assessments, zones]);

  const distributionData = useMemo(
    () => [
      { name: 'No Damage', value: totals.noDamage, color: DAMAGE_META.no_damage.color },
      { name: 'Minor Damage', value: totals.minorDamage, color: DAMAGE_META.minor_damage.color },
      { name: 'Major Damage', value: totals.majorDamage, color: DAMAGE_META.major_damage.color },
      { name: 'Destroyed', value: totals.destroyed, color: DAMAGE_META.destroyed.color },
    ],
    [totals]
  );

  const comparisonData = useMemo(
    () =>
      assessments.slice(0, 6).map((a) => ({
        name: a.title.split('—')[0].trim().slice(0, 20),
        Intact: a.summary.noDamage,
        Minor: a.summary.minorDamage,
        Major: a.summary.majorDamage,
        Destroyed: a.summary.destroyed,
      })),
    [assessments]
  );

  const topZones = useMemo(
    () =>
      zones.slice(0, 5).map((z) => ({
        name: z.zoneName.slice(0, 18),
        score: z.severityScore,
        tier: z.priorityTier,
      })),
    [zones]
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-36 w-full" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SkeletonBlock className="h-28" />
          <SkeletonBlock className="h-28" />
          <SkeletonBlock className="h-28" />
          <SkeletonBlock className="h-28" />
        </div>
        <div className="grid gap-6 lg:grid-cols-12">
          <SkeletonBlock className="h-80 lg:col-span-5" />
          <SkeletonBlock className="h-80 lg:col-span-7" />
        </div>
      </div>
    );
  }

  return (
    <motion.div
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* Subtle Aerial Header Strip */}
      <motion.div
        variants={cardSlideUp}
        className="relative overflow-hidden rounded-xl border border-hairline bg-[#0B1526]"
      >
        <SafeImage
          src={OVERVIEW_BANNER}
          alt="Desaturated top-down aerial satellite mosaic of river delta"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#080E1B]/95 via-[#080E1B]/80 to-[#080E1B]/50" />
        <div className="relative z-10 flex flex-col gap-5 p-6 sm:flex-row sm:items-end sm:justify-between sm:p-8">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#36D6F5]">
              Global Incident Workspace · Sample Demo Mode
            </p>
            <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-[#F8FAFC] sm:text-3xl">
              Disaster Intelligence Overview
            </h1>
            <p className="mt-2 text-sm text-[#CBD5E1] leading-relaxed">
              Monitor building damage assessments, inspect satellite comparison layers, and review
              prioritized response sectors backed by persisted workspace records.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/assessments/new')}
              className="btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0"
            >
              <FolderPlus className="h-4 w-4" />
              <span>New Assessment</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/analysis')}
              className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-medium text-[#F8FAFC] hover:bg-white/15 transition-colors whitespace-nowrap shrink-0"
            >
              <ScanSearch className="h-4 w-4" />
              <span>Open Workspace</span>
            </button>
          </div>
        </div>
      </motion.div>

      {error && (
        <div className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-sm text-red-700 dark:text-[#FCA5A5]">
          {error}
        </div>
      )}

      {/* Primary KPI Row */}
      <motion.div
        variants={staggerContainer}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <motion.div
          variants={cardSlideUp}
          className="surface-card card-interactive rounded-xl p-5"
        >
          <div className="flex items-center justify-between text-xs text-muted-token">
            <span>Total Buildings Analyzed</span>
            <Building2 className="h-4 w-4 opacity-70" />
          </div>
          <p className="mt-3 font-mono text-3xl font-semibold text-primary-token tabular-nums">
            <AnimatedNumber value={totals.totalBuildings} />
          </p>
          <p className="mt-1.5 text-xs text-muted-token">
            Across {assessments.length} saved assessment{assessments.length === 1 ? '' : 's'}
          </p>
        </motion.div>

        <motion.div
          variants={cardSlideUp}
          className="surface-card card-interactive rounded-xl p-5"
        >
          <div className="flex items-center justify-between text-xs text-muted-token">
            <span>Damaged Buildings</span>
            <ShieldAlert className="h-4 w-4 text-[#F97316]" />
          </div>
          <p className="mt-3 font-mono text-3xl font-semibold text-primary-token tabular-nums">
            <AnimatedNumber value={totals.damaged} />
          </p>
          <p className="mt-1.5 text-xs text-muted-token tabular-nums">
            {totals.destroyed} destroyed · {totals.majorDamage} major
          </p>
        </motion.div>

        <motion.div
          variants={cardSlideUp}
          className="surface-card card-interactive rounded-xl p-5"
        >
          <div className="flex items-center justify-between text-xs text-muted-token">
            <span>Critical Priority Zones</span>
            <Layers className="h-4 w-4 text-[#EF4444]" />
          </div>
          <p className="mt-3 font-mono text-3xl font-semibold text-primary-token tabular-nums">
            <AnimatedNumber value={totals.criticalZones} />
          </p>
          <p className="mt-1.5 text-xs text-muted-token tabular-nums">
            Out of {zones.length} evaluated sector{zones.length === 1 ? '' : 's'}
          </p>
        </motion.div>

        <motion.div
          variants={cardSlideUp}
          className="surface-card card-interactive rounded-xl p-5"
        >
          <div className="flex items-center justify-between text-xs text-muted-token">
            <span>AI Model Status</span>
            <ScanSearch className="h-4 w-4 text-accent-token" />
          </div>
          <p className="mt-3 font-display text-xl font-semibold text-primary-token">
            Demo Mode
          </p>
          <p className="mt-2 text-xs text-muted-token">
            API {health?.status === 'ok' ? 'Connected' : 'Offline'} ·{' '}
            {health?.aiModelStatus.geminiVisionConfigured ? 'Vision API ready' : 'Sample annotations'}
          </p>
        </motion.div>
      </motion.div>

      {/* Charts Row */}
      <motion.div variants={cardSlideUp} className="grid gap-6 lg:grid-cols-12">
        <div className="surface-card card-interactive rounded-xl p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-primary-token">
                Damage Distribution
              </h2>
              <p className="text-xs text-muted-token">
                Aggregate region counts (preliminary / sample data)
              </p>
            </div>
          </div>
          {totals.totalBuildings === 0 ? (
            <div className="flex h-60 items-center justify-center text-sm text-muted-token">
              No building annotations available yet.
            </div>
          ) : (
            <div className="flex flex-col items-center sm:flex-row sm:items-center gap-4">
              <div className="h-56 w-full sm:w-56 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={distributionData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={84}
                      paddingAngle={2}
                      stroke="none"
                      isAnimationActive
                      animationDuration={720}
                      animationEasing="ease-out"
                    >
                      {distributionData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#101A2B',
                        border: '1px solid rgba(148,163,184,0.2)',
                        borderRadius: '8px',
                        color: '#F8FAFC',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full space-y-2.5 text-sm">
                {distributionData.map((item) => (
                  <div key={item.name} className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-secondary-token">
                      <span
                        className="h-2.5 w-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{item.name}</span>
                    </span>
                    <span className="font-mono text-xs font-medium text-primary-token tabular-nums">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="surface-card card-interactive rounded-xl p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-primary-token">
                Damage Comparison by Assessment
              </h2>
              <p className="text-xs text-muted-token">
                Stacked building counts across recent workspace analyses
              </p>
            </div>
            <Link
              to="/analysis"
              className="text-xs font-medium text-accent-token hover:underline whitespace-nowrap"
            >
              Inspect Workspace
            </Link>
          </div>
          {comparisonData.length === 0 ? (
            <div className="flex h-60 items-center justify-center text-sm text-muted-token">
              Create an assessment to compare building counts.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisonData} margin={{ top: 8, right: 8, left: -16, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#101A2B',
                      border: '1px solid rgba(148,163,184,0.2)',
                      borderRadius: '8px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="Intact" stackId="a" fill={DAMAGE_META.no_damage.color} radius={[0, 0, 0, 0]} isAnimationActive animationDuration={680} />
                  <Bar dataKey="Minor" stackId="a" fill={DAMAGE_META.minor_damage.color} isAnimationActive animationDuration={740} />
                  <Bar dataKey="Major" stackId="a" fill={DAMAGE_META.major_damage.color} isAnimationActive animationDuration={800} />
                  <Bar dataKey="Destroyed" stackId="a" fill={DAMAGE_META.destroyed.color} radius={[4, 4, 0, 0]} isAnimationActive animationDuration={860} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </motion.div>

      {/* Priority Ranking + Recent Activity */}
      <motion.div variants={cardSlideUp} className="grid gap-6 lg:grid-cols-12">
        <div className="surface-card card-interactive rounded-xl p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-primary-token">
                Emergency Response Priority Ranking
              </h2>
              <p className="text-xs text-muted-token">
                Weighted severity index (preliminary decision-support estimate)
              </p>
            </div>
            <Link
              to="/priority-zones"
              className="inline-flex items-center gap-1 text-xs font-medium text-accent-token hover:underline"
            >
              <span>View Formula</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {topZones.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-token">No zones evaluated yet.</p>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topZones} layout="vertical" margin={{ top: 4, right: 20, left: 12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={120} tick={{ fill: '#CBD5E1', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#101A2B',
                      border: '1px solid rgba(148,163,184,0.2)',
                      borderRadius: '8px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="score" name="Severity Score" radius={[0, 4, 4, 0]} isAnimationActive animationDuration={780} animationEasing="ease-out">
                    {topZones.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={
                          entry.tier === 'Critical'
                            ? '#EF4444'
                            : entry.tier === 'High'
                            ? '#F97316'
                            : entry.tier === 'Moderate'
                            ? '#EAB308'
                            : '#22C55E'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="surface-card card-interactive rounded-xl p-5 lg:col-span-5">
          <h2 className="font-display text-base font-semibold text-primary-token">
            Recent Activity Timeline
          </h2>
          <p className="mb-4 text-xs text-muted-token">Persisted workspace events</p>
          <div className="divide-y divide-hairline">
            {activity.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-token">No activity logged yet.</p>
            ) : (
              activity.slice(0, 5).map((ev) => (
                <div key={ev.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-primary-token">{ev.action}</span>
                    <span className="font-mono text-[10px] text-muted-token tabular-nums shrink-0">
                      {new Date(ev.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-token leading-relaxed">{ev.detail}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </motion.div>

      {/* Recent Assessments Table */}
      <motion.div variants={cardSlideUp} className="surface-card overflow-hidden rounded-xl">
        <div className="flex flex-col gap-3 border-b border-hairline px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-primary-token">
              Recent Assessments
            </h2>
            <p className="text-xs text-muted-token">Select any assessment to launch satellite comparison</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-token" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter assessments..."
                aria-label="Filter recent assessments"
                className="w-48 rounded-lg border border-hairline surface-canvas py-1.5 pl-8 pr-3 text-xs text-primary-token placeholder:text-muted-token focus:border-[#36D6F5] focus:outline-none sm:w-56"
              />
            </div>
            <Link
              to="/assessments/new"
              className="text-xs font-medium text-accent-token hover:underline whitespace-nowrap"
            >
              + Add Pair
            </Link>
          </div>
        </div>

        {assessments.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<ScanSearch className="h-5 w-5" />}
              title="No assessments yet"
              description="Upload a pre/post satellite image pair or select a sample dataset to begin."
              action={
                <button
                  type="button"
                  onClick={() => navigate('/assessments/new')}
                  className="btn-primary rounded-lg px-4 py-2 text-sm font-semibold"
                >
                  Create First Assessment
                </button>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-hairline text-xs font-medium text-muted-token">
                <tr>
                  <th className="px-5 py-3">Assessment</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3 text-right">Buildings</th>
                  <th className="px-4 py-3 text-right">Major / Destroyed</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {(() => {
                  const q = searchQuery.trim().toLowerCase();
                  const filteredRows = q
                    ? assessments.filter(
                        (a) =>
                          a.title.toLowerCase().includes(q) ||
                          a.sectorName.toLowerCase().includes(q) ||
                          a.disasterType.toLowerCase().includes(q)
                      )
                    : assessments;

                  if (filteredRows.length === 0) {
                    return (
                      <tr>
                        <td colSpan={6} className="px-5 py-8 text-center text-sm text-muted-token">
                          No assessments match &ldquo;{searchQuery.trim()}&rdquo;.
                        </td>
                      </tr>
                    );
                  }

                  return filteredRows.map((a) => (
                    <tr
                      key={a.id}
                      onClick={() => navigate(`/analysis/${a.id}`)}
                      className="cursor-pointer transition-colors hover:surface-elevated"
                    >
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-primary-token">{a.title}</p>
                        <p className="text-xs text-muted-token">{a.sectorName}</p>
                      </td>
                      <td className="px-4 py-3.5 capitalize text-secondary-token">{a.disasterType}</td>
                      <td className="px-4 py-3.5 text-xs text-muted-token">
                        {a.isDemoData ? 'Demo Sample' : 'Gemini Vision (Exp.)'}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-primary-token">
                        {a.summary.totalBuildings}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#F97316]">
                        {a.summary.criticalCount}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-accent-token">
                          <span>Inspect</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </td>
                    </tr>
                  ));
                })()}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>

      <DisclaimerBanner compact />
    </motion.div>
  );
}
