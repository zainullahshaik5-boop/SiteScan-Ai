import React, { useCallback, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';

const INTRO_DURATION_MS = 2500;
const SAT_BG = '/src/assets/images/sat_login_backdrop_1798002340943.jpg';

const SCAN_PARTICLES = [
  { x: '16%', y: '24%', delay: '0ms', size: 3 },
  { x: '26%', y: '68%', delay: '180ms', size: 2.5 },
  { x: '74%', y: '20%', delay: '120ms', size: 3 },
  { x: '84%', y: '62%', delay: '320ms', size: 2.5 },
  { x: '36%', y: '16%', delay: '260ms', size: 2 },
  { x: '64%', y: '78%', delay: '80ms', size: 2.5 },
  { x: '12%', y: '54%', delay: '400ms', size: 2 },
  { x: '88%', y: '38%', delay: '220ms', size: 2 },
  { x: '48%', y: '86%', delay: '300ms', size: 2 },
  { x: '56%', y: '14%', delay: '150ms', size: 2 },
];

/**
 * Returns true on every fresh page load / browser refresh unless the user prefers reduced motion.
 * Internal route navigation never remounts App, so the intro will NOT replay between pages.
 */
export function shouldPlayIntro(): boolean {
  if (typeof window === 'undefined') return false;
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export function IntroSequence({ onComplete }: { onComplete: () => void }) {
  const finishedRef = useRef(false);

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onComplete();
  }, [onComplete]);

  useEffect(() => {
    const autoTimer = window.setTimeout(finish, INTRO_DURATION_MS);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        finish();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(autoTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [finish]);

  return (
    <motion.div
      role="region"
      aria-label="SiteScan-AI opening introduction"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.02 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#050B16] text-[#F8FAFC]"
    >
      {/* Subtle animated satellite backdrop */}
      <img
        src={SAT_BG}
        alt=""
        aria-hidden="true"
        className="intro-sat-backdrop pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
      />

      {/* Radial midnight navy vignette + ambient cyan glow */}
      <div
        className="intro-aura pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(54, 214, 245, 0.16) 0%, rgba(16, 26, 43, 0.58) 38%, rgba(5, 11, 22, 0.94) 74%)',
        }}
        aria-hidden="true"
      />

      {/* Animated geospatial coordinate grid */}
      <div
        className="pointer-events-none absolute inset-0 intro-grid opacity-[0.22]"
        aria-hidden="true"
      />

      {/* Full-screen scanning line sweeping across background */}
      <div
        className="intro-full-scan pointer-events-none absolute inset-x-0 top-0 h-20"
        style={{
          background:
            'linear-gradient(180deg, rgba(54,214,245,0) 0%, rgba(54,214,245,0.12) 72%, rgba(54,214,245,0.58) 97%, rgba(248,250,252,0.85) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Subtle floating telemetry particles */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {SCAN_PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className="intro-particle absolute rounded-full bg-[#36D6F5]"
            style={{
              left: p.x,
              top: p.y,
              width: p.size,
              height: p.size,
              animationDelay: p.delay,
            }}
          />
        ))}
      </div>

      {/* Skip Intro button */}
      <motion.button
        type="button"
        onClick={finish}
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.15 }}
        className="absolute right-5 top-5 z-20 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-[#CBD5E1] backdrop-blur-sm transition-colors hover:border-[#36D6F5]/60 hover:bg-white/10 hover:text-[#F8FAFC] whitespace-nowrap"
      >
        <span>Skip Intro</span>
        <ArrowRight className="h-3.5 w-3.5" />
      </motion.button>

      {/* Centerpiece Digital Earth + Orbital Satellite Scan */}
      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.88 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="relative mb-6 flex h-44 w-44 items-center justify-center sm:h-52 sm:w-52"
        >
          {/* Outer orbital ring */}
          <svg
            viewBox="0 0 240 240"
            className="absolute inset-0 h-full w-full intro-orbit-spin"
            aria-hidden="true"
          >
            <ellipse
              cx="120"
              cy="120"
              rx="108"
              ry="42"
              transform="rotate(-24 120 120)"
              fill="none"
              stroke="rgba(54, 214, 245, 0.42)"
              strokeWidth="1"
              strokeDasharray="4 6"
            />
            <g transform="rotate(-24 120 120)">
              <circle cx="228" cy="120" r="4" fill="#36D6F5" />
              <circle cx="228" cy="120" r="10" fill="rgba(54, 214, 245, 0.24)" />
              <line x1="228" y1="120" x2="180" y2="120" stroke="rgba(54,214,245,0.45)" strokeWidth="1" />
            </g>
          </svg>

          {/* Digital Earth Sphere */}
          <div className="relative h-32 w-32 overflow-hidden rounded-full border border-[#36D6F5]/45 bg-[#081529] shadow-[0_0_54px_rgba(54,214,245,0.22)] sm:h-36 sm:w-36">
            <svg viewBox="0 0 160 160" className="h-full w-full" aria-hidden="true">
              <line x1="0" y1="40" x2="160" y2="40" stroke="rgba(100,140,255,0.24)" strokeWidth="0.8" />
              <line x1="0" y1="80" x2="160" y2="80" stroke="rgba(54,214,245,0.34)" strokeWidth="0.9" />
              <line x1="0" y1="120" x2="160" y2="120" stroke="rgba(100,140,255,0.24)" strokeWidth="0.8" />

              <ellipse cx="80" cy="80" rx="28" ry="79" fill="none" stroke="rgba(54,214,245,0.26)" strokeWidth="0.8" />
              <ellipse cx="80" cy="80" rx="56" ry="79" fill="none" stroke="rgba(100,140,255,0.22)" strokeWidth="0.8" />
              <line x1="80" y1="0" x2="80" y2="160" stroke="rgba(54,214,245,0.3)" strokeWidth="0.8" />

              <path
                d="M28 58 L46 44 L66 49 L62 66 L50 78 L58 102 L46 122 L32 110 L36 86 L24 72 Z"
                fill="rgba(54,214,245,0.16)"
                stroke="rgba(54,214,245,0.5)"
                strokeWidth="0.9"
              />
              <path
                d="M88 46 L112 38 L134 54 L126 74 L138 94 L118 118 L96 108 L100 84 L86 68 Z"
                fill="rgba(100,140,255,0.16)"
                stroke="rgba(54,214,245,0.45)"
                strokeWidth="0.9"
              />

              <rect x="44" y="60" width="8" height="8" fill="none" stroke="#F97316" strokeWidth="1.2" />
              <rect x="108" y="66" width="10" height="10" fill="none" stroke="#36D6F5" strokeWidth="1.2" />
              <rect x="114" y="96" width="7" height="7" fill="none" stroke="#EF4444" strokeWidth="1.2" />
            </svg>

            {/* Sphere horizontal scan beam */}
            <div
              className="intro-scan-beam pointer-events-none absolute inset-x-0 h-10"
              style={{
                background:
                  'linear-gradient(180deg, rgba(54,214,245,0) 0%, rgba(54,214,245,0.32) 70%, rgba(54,214,245,0.92) 98%, rgba(248,250,252,0.95) 100%)',
              }}
              aria-hidden="true"
            />
          </div>
        </motion.div>

        {/* SiteScan-AI Viewfinder Logo + Brand Name */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="flex items-center gap-3.5"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#36D6F5]/45 bg-[#0E1E36]/90 text-[#36D6F5] shadow-[0_0_24px_rgba(54,214,245,0.22)]">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
              <path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9" strokeLinecap="round" />
              <path d="M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9" strokeLinecap="round" />
              <path d="M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15" strokeLinecap="round" />
              <path d="M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15" strokeLinecap="round" />
              <rect x="8.5" y="8.5" width="7" height="7" rx="1" />
            </svg>
          </div>
          <h1 className="font-display text-4xl font-semibold tracking-tight text-[#F8FAFC] sm:text-5xl">
            SiteScan<span className="text-[#36D6F5]">-AI</span>
          </h1>
        </motion.div>

        {/* Required Tagline Reveal */}
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.58, delay: 0.44, ease: [0.16, 1, 0.3, 1] }}
          className="mt-3.5 text-sm font-medium tracking-[0.14em] uppercase text-[#94A3B8] sm:text-base"
        >
          AI-Powered Disaster Intelligence
        </motion.p>

        {/* Minimal scanning progress bar */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.35, delay: 0.25 }}
          className="mt-8 h-[2px] w-48 overflow-hidden rounded-full bg-white/10"
        >
          <div className="intro-progress-bar h-full w-full origin-left bg-[#36D6F5]" />
        </motion.div>
      </div>
    </motion.div>
  );
}
