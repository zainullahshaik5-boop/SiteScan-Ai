import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';

const INTRO_SESSION_KEY = 'sitescan_intro_seen';
const INTRO_DURATION_MS = 2550;
const FADE_DURATION_MS = 420;

const SCAN_PARTICLES = [
  { x: '18%', y: '26%', delay: '0ms', size: 3 },
  { x: '28%', y: '68%', delay: '180ms', size: 2 },
  { x: '74%', y: '22%', delay: '120ms', size: 3 },
  { x: '82%', y: '62%', delay: '320ms', size: 2 },
  { x: '36%', y: '18%', delay: '260ms', size: 2 },
  { x: '66%', y: '78%', delay: '80ms', size: 2.5 },
  { x: '14%', y: '54%', delay: '400ms', size: 2 },
  { x: '87%', y: '38%', delay: '220ms', size: 2 },
];

export function shouldPlayIntro(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return false;
  }
  try {
    return window.sessionStorage.getItem(INTRO_SESSION_KEY) !== '1';
  } catch {
    return false;
  }
}

export function markIntroSeen(): void {
  try {
    window.sessionStorage.setItem(INTRO_SESSION_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

export function IntroSequence({ onComplete }: { onComplete: () => void }) {
  const [exiting, setExiting] = useState(false);

  const finish = useCallback(() => {
    markIntroSeen();
    setExiting(true);
    window.setTimeout(() => {
      onComplete();
    }, FADE_DURATION_MS);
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
    <div
      role="region"
      aria-label="SiteScan-AI opening introduction"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#050B16] text-[#F8FAFC] transition-opacity duration-[420ms] ease-out ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Radial ambient horizon glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 44%, rgba(54, 214, 245, 0.14) 0%, rgba(16, 26, 43, 0.45) 36%, rgba(5, 11, 22, 0.98) 72%)',
        }}
        aria-hidden="true"
      />

      {/* Subtle geographic coordinate grid */}
      <div
        className="pointer-events-none absolute inset-0 intro-grid opacity-[0.18]"
        aria-hidden="true"
      />

      {/* Subtle scanning particles */}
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
      <button
        type="button"
        onClick={finish}
        className="absolute right-5 top-5 z-20 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#36D6F5]/50 hover:text-[#F8FAFC] whitespace-nowrap"
      >
        <span>Skip Intro</span>
        <ArrowRight className="h-3.5 w-3.5" />
      </button>

      {/* Centerpiece Digital Earth + Orbital Satellite Scan */}
      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        <div className="relative mb-7 flex h-48 w-48 items-center justify-center sm:h-56 sm:w-56">
          {/* Outer faint orbital ring */}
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
              stroke="rgba(54, 214, 245, 0.36)"
              strokeWidth="1"
              strokeDasharray="4 6"
            />
            <g transform="rotate(-24 120 120)">
              <circle cx="228" cy="120" r="4" fill="#36D6F5" />
              <circle cx="228" cy="120" r="9" fill="rgba(54, 214, 245, 0.22)" />
              <line x1="228" y1="120" x2="180" y2="120" stroke="rgba(54,214,245,0.4)" strokeWidth="1" />
            </g>
          </svg>

          {/* Digital Earth Sphere */}
          <div className="relative h-36 w-36 overflow-hidden rounded-full border border-[#36D6F5]/35 bg-[#081529] shadow-[0_0_48px_rgba(54,214,245,0.16)] sm:h-40 sm:w-40">
            <svg viewBox="0 0 160 160" className="h-full w-full" aria-hidden="true">
              {/* Latitude lines */}
              <line x1="0" y1="40" x2="160" y2="40" stroke="rgba(100,140,255,0.22)" strokeWidth="0.8" />
              <line x1="0" y1="80" x2="160" y2="80" stroke="rgba(54,214,245,0.32)" strokeWidth="0.9" />
              <line x1="0" y1="120" x2="160" y2="120" stroke="rgba(100,140,255,0.22)" strokeWidth="0.8" />

              {/* Meridian ellipses */}
              <ellipse cx="80" cy="80" rx="28" ry="79" fill="none" stroke="rgba(54,214,245,0.24)" strokeWidth="0.8" />
              <ellipse cx="80" cy="80" rx="56" ry="79" fill="none" stroke="rgba(100,140,255,0.20)" strokeWidth="0.8" />
              <line x1="80" y1="0" x2="80" y2="160" stroke="rgba(54,214,245,0.28)" strokeWidth="0.8" />

              {/* Abstract stylized continent outlines */}
              <path
                d="M28 58 L46 44 L66 49 L62 66 L50 78 L58 102 L46 122 L32 110 L36 86 L24 72 Z"
                fill="rgba(54,214,245,0.14)"
                stroke="rgba(54,214,245,0.45)"
                strokeWidth="0.9"
              />
              <path
                d="M88 46 L112 38 L134 54 L126 74 L138 94 L118 118 L96 108 L100 84 L86 68 Z"
                fill="rgba(100,140,255,0.14)"
                stroke="rgba(54,214,245,0.42)"
                strokeWidth="0.9"
              />

              {/* Targeted scan markers */}
              <rect x="44" y="60" width="8" height="8" fill="none" stroke="#F97316" strokeWidth="1.2" />
              <rect x="108" y="66" width="10" height="10" fill="none" stroke="#36D6F5" strokeWidth="1.2" />
              <rect x="114" y="96" width="7" height="7" fill="none" stroke="#EF4444" strokeWidth="1.2" />
            </svg>

            {/* Horizontal Satellite Scan Beam */}
            <div
              className="intro-scan-beam pointer-events-none absolute inset-x-0 h-10"
              style={{
                background:
                  'linear-gradient(180deg, rgba(54,214,245,0) 0%, rgba(54,214,245,0.28) 70%, rgba(54,214,245,0.92) 98%, rgba(248,250,252,0.95) 100%)',
              }}
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Brand Name Reveal */}
        <h1 className="intro-reveal-title font-display text-4xl font-semibold tracking-tight text-[#F8FAFC] sm:text-5xl">
          SiteScan<span className="text-[#36D6F5]">-AI</span>
        </h1>

        {/* Required Tagline Reveal */}
        <p className="intro-reveal-tagline mt-3 max-w-md text-sm font-medium tracking-wide text-[#94A3B8] sm:text-base">
          AI-Powered Post-Disaster Building Intelligence
        </p>

        {/* Minimal progress bar */}
        <div className="mt-8 h-[2px] w-48 overflow-hidden rounded-full bg-white/10">
          <div className="intro-progress-bar h-full w-full origin-left bg-[#36D6F5]" />
        </div>
      </div>
    </div>
  );
}
