import React, { useState } from 'react';
import { AlertTriangle, Satellite } from 'lucide-react';
import { GROUND_VERIFICATION_DISCLAIMER } from '../../types/domain';

export function BrandMark({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0E1E36] border border-[#36D6F5]/35 text-[#36D6F5]">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9" strokeLinecap="round" />
          <path d="M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9" strokeLinecap="round" />
          <path d="M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15" strokeLinecap="round" />
          <path d="M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15" strokeLinecap="round" />
          <rect x="8.5" y="8.5" width="7" height="7" rx="1" />
        </svg>
      </div>
      {!collapsed && (
        <span className="font-display text-[17px] font-semibold tracking-tight text-primary-token whitespace-nowrap shrink-0">
          SiteScan-AI
        </span>
      )}
    </div>
  );
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-[#101A2B] text-[#94A3B8] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Satellite className="h-6 w-6 opacity-70" />
        <span className="text-xs font-medium">{fallbackTitle || 'Satellite image unavailable'}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function DisclaimerBanner({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`surface-secondary flex items-start gap-3 rounded-lg border border-hairline ${
        compact ? 'px-3.5 py-2.5' : 'px-4 py-3'
      }`}
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316]" aria-hidden="true" />
      <p className={`${compact ? 'text-xs' : 'text-[13px]'} leading-relaxed text-secondary-token`}>
        <strong className="font-semibold text-primary-token">Decision-Support Notice: </strong>
        {GROUND_VERIFICATION_DISCLAIMER}
      </p>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-primary-token sm:text-[26px]">
          {title}
        </h1>
        {description && (
          <p className="mt-1 max-w-3xl text-sm text-muted-token leading-relaxed">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="surface-card flex flex-col items-center justify-center rounded-xl px-6 py-12 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg surface-elevated text-muted-token">
        {icon}
      </div>
      <h3 className="font-display text-base font-semibold text-primary-token">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-muted-token">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function SkeletonBlock({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg surface-elevated ${className}`} />;
}
