import React, { useEffect } from 'react';
import { X } from 'lucide-react';

const SHORTCUTS = [
  { keys: 'Ctrl / Cmd + K', label: 'Open command palette' },
  { keys: '?', label: 'Show keyboard shortcuts' },
  { keys: 'G then O', label: 'Go to Overview dashboard' },
  { keys: 'G then N', label: 'Go to New Assessment' },
  { keys: 'G then A', label: 'Go to Damage Analysis workspace' },
  { keys: 'G then M', label: 'Go to Interactive Map' },
  { keys: 'G then P', label: 'Go to Priority Zones' },
  { keys: 'G then B', label: 'Go to Batch Processing' },
  { keys: 'G then R', label: 'Go to Reports & Exports' },
  { keys: 'G then E', label: 'Go to Model Performance' },
  { keys: 'G then D', label: 'Go to Methodology' },
  { keys: 'G then S', label: 'Go to Settings' },
];

export function ShortcutsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
    >
      <div
        className="surface-card w-full max-w-lg rounded-xl p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-primary-token">
            Keyboard Shortcuts
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-muted-token hover:surface-elevated hover:text-primary-token"
            aria-label="Close shortcuts dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="divide-y divide-hairline">
          {SHORTCUTS.map((s) => (
            <div key={s.keys} className="flex items-center justify-between py-2.5 text-sm">
              <span className="text-secondary-token">{s.label}</span>
              <kbd className="rounded border border-hairline px-2 py-0.5 font-mono text-xs text-primary-token tabular-nums">
                {s.keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
