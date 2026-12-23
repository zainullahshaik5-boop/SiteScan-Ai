import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  Bell,
  BookOpen,
  FileBarChart2,
  FolderPlus,
  Keyboard,
  Layers,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  ScanSearch,
  Search,
  Settings,
  ShieldAlert,
  Sun,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import type { ActivityEvent } from '../types/domain';
import { BrandMark } from '../components/ui/Common';
import { CommandPalette } from '../components/CommandPalette';
import { ShortcutsModal } from '../components/ShortcutsModal';

interface NavEntry {
  to: string;
  label: string;
  shortHint: string;
  icon: React.ReactNode;
}

const NAV_ITEMS: NavEntry[] = [
  { to: '/overview', label: 'Overview', shortHint: 'G O', icon: <LayoutDashboard className="h-[18px] w-[18px]" /> },
  { to: '/assessments/new', label: 'New Assessment', shortHint: 'G N', icon: <FolderPlus className="h-[18px] w-[18px]" /> },
  { to: '/analysis', label: 'Damage Analysis', shortHint: 'G A', icon: <ScanSearch className="h-[18px] w-[18px]" /> },
  { to: '/map', label: 'Interactive Map', shortHint: 'G M', icon: <MapIcon className="h-[18px] w-[18px]" /> },
  { to: '/priority-zones', label: 'Priority Zones', shortHint: 'G P', icon: <ShieldAlert className="h-[18px] w-[18px]" /> },
  { to: '/batches', label: 'Batch Processing', shortHint: 'G B', icon: <Layers className="h-[18px] w-[18px]" /> },
  { to: '/reports', label: 'Reports & Exports', shortHint: 'G R', icon: <FileBarChart2 className="h-[18px] w-[18px]" /> },
  { to: '/model-performance', label: 'Model Performance', shortHint: 'G E', icon: <Activity className="h-[18px] w-[18px]" /> },
  { to: '/methodology', label: 'Methodology', shortHint: 'G D', icon: <BookOpen className="h-[18px] w-[18px]" /> },
  { to: '/settings', label: 'Settings', shortHint: 'G S', icon: <Settings className="h-[18px] w-[18px]" /> },
];

const ROUTE_TITLES: Record<string, string> = {
  '/overview': 'Overview',
  '/assessments/new': 'New Assessment',
  '/analysis': 'Damage Analysis',
  '/map': 'Interactive Map',
  '/priority-zones': 'Priority Zones',
  '/batches': 'Batch Processing',
  '/reports': 'Reports & Exports',
  '/model-performance': 'Model Performance',
  '/methodology': 'Methodology',
  '/settings': 'Settings',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, health, logout, authProvider, emailVerified, resendVerification, refreshVerification } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [verifying, setVerifying] = useState(false);

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [recentActivity, setRecentActivity] = useState<ActivityEvent[]>([]);
  const gChordRef = useRef<number>(0);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
  }, [location.pathname]);

  // Global keyboard shortcuts (Ctrl/Cmd+K, ?, G+<key>)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }

      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }

      if (key === 'g') {
        gChordRef.current = Date.now();
        return;
      }

      if (Date.now() - gChordRef.current < 1100) {
        gChordRef.current = 0;
        const map: Record<string, string> = {
          o: '/overview',
          n: '/assessments/new',
          a: '/analysis',
          m: '/map',
          p: '/priority-zones',
          b: '/batches',
          r: '/reports',
          e: '/model-performance',
          d: '/methodology',
          s: '/settings',
        };
        if (map[key]) {
          e.preventDefault();
          navigate(map[key]);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  const toggleNotifications = async () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next) {
      try {
        const res = await api.getActivity();
        setRecentActivity(res.activity.slice(0, 6));
      } catch {
        // leave current list
      }
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const basePath = Object.keys(ROUTE_TITLES).find((p) => location.pathname.startsWith(p));
  const currentTitle = basePath ? ROUTE_TITLES[basePath] : 'Disaster Intelligence';

  const initials = (user?.name || 'SS')
    .split(' ')
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="surface-canvas flex min-h-screen w-full text-primary-token">
      {/* Desktop Sidebar */}
      <motion.aside
        initial={{ x: -16, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
        className={`no-print hidden lg:flex shrink-0 flex-col surface-secondary border-r border-hairline transition-[width] duration-200 ${
          collapsed ? 'w-[74px]' : 'w-[252px]'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-hairline px-4">
          <button
            type="button"
            onClick={() => navigate('/overview')}
            className="text-left focus-visible:outline-offset-4"
            aria-label="Go to Overview"
          >
            <BrandMark collapsed={collapsed} />
          </button>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className="rounded-md p-1.5 text-muted-token hover:surface-elevated hover:text-primary-token"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="flex justify-center border-b border-hairline py-2.5">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="rounded-md p-1.5 text-muted-token hover:surface-elevated hover:text-primary-token"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              title={collapsed ? `${item.label} (${item.shortHint})` : undefined}
              className={({ isActive }) =>
                `group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'text-accent-token'
                    : 'text-secondary-token hover:surface-elevated hover:text-primary-token'
                } ${collapsed ? 'justify-center px-0' : ''}`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="sidebar-active-indicator"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="pointer-events-none absolute inset-0 rounded-lg bg-accent-soft"
                    >
                      <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[#0284C7] dark:bg-[#36D6F5]" />
                    </motion.span>
                  )}
                  <span className="relative z-10 shrink-0 transition-transform duration-150 group-hover:scale-105">
                    {item.icon}
                  </span>
                  {!collapsed && (
                    <>
                      <span className="relative z-10 truncate flex-1">{item.label}</span>
                      <span className="relative z-10 font-mono text-[10px] text-muted-token opacity-0 group-hover:opacity-80 transition-opacity">
                        {item.shortHint}
                      </span>
                    </>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-hairline p-3">
          {!collapsed && (
            <div className="mb-2 rounded-lg px-3 py-2 surface-elevated">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-token">Model Status</span>
                <span className="font-medium text-[#F97316]">Demo Mode</span>
              </div>
              <p className="mt-1 text-[11px] text-muted-token leading-snug">
                API {health?.status === 'ok' ? 'Connected' : 'Offline'} · Weights unloaded
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-token hover:surface-elevated hover:text-[#EF4444] transition-colors ${
              collapsed ? 'justify-center px-0' : ''
            }`}
            title={collapsed ? 'Sign out' : undefined}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </motion.aside>

      {/* Mobile Sidebar Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 lg:hidden bg-black/60 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          >
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
              className="surface-secondary flex h-full w-72 max-w-[82vw] flex-col border-r border-hairline"
              onClick={(e) => e.stopPropagation()}
            >
            <div className="flex h-16 items-center justify-between border-b border-hairline px-4">
              <BrandMark />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-md p-1.5 text-muted-token hover:text-primary-token"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-accent-soft text-accent-token'
                        : 'text-secondary-token hover:surface-elevated hover:text-primary-token'
                    }`
                  }
                >
                  <span className="shrink-0">{item.icon}</span>
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>
            <div className="border-t border-hairline p-3">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-token hover:surface-elevated hover:text-[#EF4444]"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-hairline surface-secondary/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-muted-token hover:surface-elevated hover:text-primary-token lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-muted-token">SiteScan-AI</span>
              <span className="hidden sm:inline text-muted-token" aria-hidden="true">/</span>
              <span className="truncate font-medium text-primary-token">{currentTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden md:flex items-center gap-2.5 rounded-lg surface-elevated px-3 py-1.5 text-xs text-muted-token hover:text-primary-token transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Search & Jump</span>
              <kbd className="rounded border border-hairline px-1 py-0.5 font-mono text-[10px]">
                Ctrl+K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="rounded-lg p-2 text-muted-token hover:surface-elevated hover:text-primary-token md:hidden"
              aria-label="Open command search"
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              className="hidden sm:inline-flex rounded-lg p-2 text-muted-token hover:surface-elevated hover:text-primary-token"
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts (?)"
            >
              <Keyboard className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg p-2 text-muted-token hover:surface-elevated hover:text-primary-token"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => void toggleNotifications()}
                className="rounded-lg p-2 text-muted-token hover:surface-elevated hover:text-primary-token"
                aria-label="Recent activity notifications"
              >
                <Bell className="h-4 w-4" />
              </button>
              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.98 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="surface-card absolute right-0 mt-2 w-80 max-w-[90vw] rounded-xl p-3 shadow-2xl z-40"
                  >
                    <div className="mb-2 flex items-center justify-between px-1">
                      <span className="text-xs font-semibold text-primary-token">Recent Activity</span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs text-muted-token hover:text-primary-token"
                      >
                        Close
                      </button>
                    </div>
                    <div className="divide-y divide-hairline">
                      {recentActivity.length === 0 ? (
                        <p className="px-1 py-4 text-xs text-muted-token">No recent events recorded.</p>
                      ) : (
                        recentActivity.map((ev) => (
                          <div key={ev.id} className="py-2.5 px-1">
                            <p className="text-xs font-medium text-primary-token">{ev.action}</p>
                            <p className="mt-0.5 text-[11px] text-muted-token leading-snug">{ev.detail}</p>
                            <p className="mt-1 font-mono text-[10px] text-muted-token tabular-nums">
                              {new Date(ev.createdAt).toLocaleString()}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => navigate('/settings')}
              className="ml-1 flex items-center gap-2 rounded-lg pl-1 pr-2 py-1 hover:surface-elevated transition-colors whitespace-nowrap shrink-0"
              title="Account & Settings"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-accent-soft font-display text-xs font-semibold text-accent-token">
                {initials}
              </span>
              <span className="hidden xl:inline text-xs font-medium text-primary-token max-w-[120px] truncate">
                {user?.name}
              </span>
            </button>
          </div>
        </header>

        {authProvider === 'firebase' && !emailVerified && (
          <div className="no-print border-b border-[#F97316]/30 bg-[#F97316]/10 px-4 py-2.5 sm:px-6">
            <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 text-xs text-primary-token">
              <span>
                Verify your email address (<strong>{user?.email}</strong>) to unlock cloud profile and Firestore saves.
              </span>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  disabled={verifying}
                  onClick={async () => {
                    setVerifying(true);
                    try {
                      await resendVerification();
                      notify('Verification sent', 'Check your inbox for the verification link.', 'success');
                    } catch (err) {
                      notify('Could not resend', err instanceof Error ? err.message : 'Please try again shortly.', 'error');
                    } finally {
                      setVerifying(false);
                    }
                  }}
                  className="font-semibold text-[#F97316] hover:underline whitespace-nowrap"
                >
                  Resend email
                </button>
                <button
                  type="button"
                  disabled={verifying}
                  onClick={async () => {
                    setVerifying(true);
                    try {
                      const ok = await refreshVerification();
                      if (ok) {
                        notify('Email verified', 'Your cloud profile is now synced with Firestore.', 'success');
                      } else {
                        notify('Not verified yet', 'Click the link in your email first, then refresh.', 'info');
                      }
                    } finally {
                      setVerifying(false);
                    }
                  }}
                  className="font-semibold text-accent-token hover:underline whitespace-nowrap"
                >
                  I&apos;ve verified
                </button>
              </div>
            </div>
          </div>
        )}

        <motion.main
          key={location.pathname}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-8"
        >
          {children}
        </motion.main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />
      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
