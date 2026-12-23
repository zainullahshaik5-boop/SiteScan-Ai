import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  BookOpen,
  FileBarChart2,
  FolderPlus,
  Layers,
  LayoutDashboard,
  Map as MapIcon,
  Moon,
  Search,
  Settings,
  ShieldAlert,
  ScanSearch,
  Sun,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface CommandItem {
  id: string;
  label: string;
  section: string;
  shortcut?: string;
  icon: React.ReactNode;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onOpenShortcuts,
}: {
  open: boolean;
  onClose: () => void;
  onOpenShortcuts: () => void;
}) {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const commands = useMemo<CommandItem[]>(
    () => [
      {
        id: 'nav-overview',
        label: 'Overview — Disaster Intelligence Overview',
        section: 'Navigation',
        shortcut: 'G then O',
        icon: <LayoutDashboard className="h-4 w-4" />,
        run: () => navigate('/overview'),
      },
      {
        id: 'nav-new',
        label: 'New Assessment — Upload or select satellite pair',
        section: 'Navigation',
        shortcut: 'G then N',
        icon: <FolderPlus className="h-4 w-4" />,
        run: () => navigate('/assessments/new'),
      },
      {
        id: 'nav-analysis',
        label: 'Damage Analysis — Satellite comparison workspace',
        section: 'Navigation',
        shortcut: 'G then A',
        icon: <ScanSearch className="h-4 w-4" />,
        run: () => navigate('/analysis'),
      },
      {
        id: 'nav-map',
        label: 'Interactive Map — Pixel-coordinate spatial view',
        section: 'Navigation',
        shortcut: 'G then M',
        icon: <MapIcon className="h-4 w-4" />,
        run: () => navigate('/map'),
      },
      {
        id: 'nav-priority',
        label: 'Priority Zones — Emergency response ranking',
        section: 'Navigation',
        shortcut: 'G then P',
        icon: <ShieldAlert className="h-4 w-4" />,
        run: () => navigate('/priority-zones'),
      },
      {
        id: 'nav-batches',
        label: 'Batch Processing — Queue & job progress',
        section: 'Navigation',
        shortcut: 'G then B',
        icon: <Layers className="h-4 w-4" />,
        run: () => navigate('/batches'),
      },
      {
        id: 'nav-reports',
        label: 'Reports & Exports — PNG, CSV, GeoJSON, PDF',
        section: 'Navigation',
        shortcut: 'G then R',
        icon: <FileBarChart2 className="h-4 w-4" />,
        run: () => navigate('/reports'),
      },
      {
        id: 'nav-model',
        label: 'Model Performance — Evaluation status & metrics',
        section: 'Navigation',
        shortcut: 'G then E',
        icon: <Activity className="h-4 w-4" />,
        run: () => navigate('/model-performance'),
      },
      {
        id: 'nav-methodology',
        label: 'Methodology — Formula, dataset & limitations',
        section: 'Navigation',
        shortcut: 'G then D',
        icon: <BookOpen className="h-4 w-4" />,
        run: () => navigate('/methodology'),
      },
      {
        id: 'nav-settings',
        label: 'Settings — Theme, thresholds & account',
        section: 'Navigation',
        shortcut: 'G then S',
        icon: <Settings className="h-4 w-4" />,
        run: () => navigate('/settings'),
      },
      {
        id: 'act-theme',
        label: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Theme`,
        section: 'Actions',
        icon: theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />,
        run: () => toggleTheme(),
      },
      {
        id: 'act-shortcuts',
        label: 'Show Keyboard Shortcuts',
        section: 'Actions',
        shortcut: '?',
        icon: <BookOpen className="h-4 w-4" />,
        run: () => onOpenShortcuts(),
      },
    ],
    [navigate, onOpenShortcuts, theme, toggleTheme]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) => c.label.toLowerCase().includes(q) || c.section.toLowerCase().includes(q)
    );
  }, [commands, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].run();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, filtered, onClose, open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-4 pt-[14vh] backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="surface-card w-full max-w-xl overflow-hidden rounded-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-hairline px-4 py-3">
          <Search className="h-4 w-4 text-muted-token shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Jump to a page or run an action..."
            className="w-full bg-transparent text-sm text-primary-token placeholder:text-muted-token focus:outline-none"
          />
          <kbd className="rounded border border-hairline px-1.5 py-0.5 font-mono text-[11px] text-muted-token">
            Esc
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-muted-token">
              No matching pages or actions found.
            </p>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.run();
                  onClose();
                }}
                onMouseEnter={() => setActiveIndex(idx)}
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                  idx === activeIndex
                    ? 'bg-accent-soft text-accent-token'
                    : 'text-secondary-token hover:surface-elevated'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="shrink-0 opacity-80">{item.icon}</span>
                  <span className="truncate font-medium">{item.label}</span>
                </span>
                {item.shortcut && (
                  <kbd className="shrink-0 rounded border border-hairline px-1.5 py-0.5 font-mono text-[11px] text-muted-token">
                    {item.shortcut}
                  </kbd>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
