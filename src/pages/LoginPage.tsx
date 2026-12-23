import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, ApiError, isStaticDemoMode, subscribeStaticDemoMode } from '../services/api';
import { BrandMark, SafeImage } from '../components/ui/Common';
import { GROUND_VERIFICATION_DISCLAIMER } from '../types/domain';

const SAVED_EMAIL_KEY = 'sitescan_remembered_email';
const LOGIN_BACKDROP = '/src/assets/images/sat_login_backdrop_1798002340943.jpg';

function resolveSafeRedirect(from: unknown): string {
  if (typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') && from !== '/login') {
    return from;
  }
  return '/overview';
}

export function LoginPage() {
  const { login, register, isAuthenticated } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = resolveSafeRedirect((location.state as { from?: unknown } | null)?.from);

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [allowRegistration, setAllowRegistration] = useState(true);
  const [name, setName] = useState('');
  const [organization, setOrganization] = useState('');
  const [email, setEmail] = useState(() => {
    try {
      return window.localStorage.getItem(SAVED_EMAIL_KEY) || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberEmail, setRememberEmail] = useState(() => Boolean(email));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [staticDemo, setStaticDemo] = useState(() => isStaticDemoMode());

  useEffect(() => {
    if (isAuthenticated) navigate(redirectTarget, { replace: true });
  }, [isAuthenticated, navigate, redirectTarget]);

  useEffect(() => {
    const unsubscribe = subscribeStaticDemoMode((active) => setStaticDemo(active));
    void api
      .authConfig()
      .then((res) => {
        setAllowRegistration(res.allowRegistration);
        setStaticDemo(isStaticDemoMode());
      })
      .catch(() => {
        setAllowRegistration(false);
        setStaticDemo(isStaticDemoMode());
      });
    return unsubscribe;
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (mode === 'register' && name.trim().length < 2) {
      setError('Enter your full name to create an account.');
      return;
    }
    if (password.length < (mode === 'register' ? 8 : 1)) {
      setError(
        mode === 'register'
          ? 'Password must be at least 8 characters long.'
          : 'Enter your password to continue.'
      );
      return;
    }

    setLoading(true);
    try {
      if (rememberEmail) {
        window.localStorage.setItem(SAVED_EMAIL_KEY, trimmedEmail);
      } else {
        window.localStorage.removeItem(SAVED_EMAIL_KEY);
      }
    } catch {
      // ignore storage errors
    }

    try {
      if (mode === 'login') {
        await login(trimmedEmail, password);
        notify(
          'Welcome back',
          isStaticDemoMode()
            ? 'Signed in using local browser Demo Mode (no backend server detected on this host).'
            : 'Signed in to SiteScan-AI workspace.',
          'success'
        );
      } else {
        await register({ name: name.trim(), email: trimmedEmail, password, organization });
        notify(
          'Account created',
          isStaticDemoMode()
            ? 'Account created in local browser Demo Mode (no backend server detected on this host).'
            : 'Welcome to SiteScan-AI.',
          'success'
        );
      }
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to authenticate right now. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (role: 'coordinator' | 'admin') => {
    setMode('login');
    setError(null);
    if (role === 'coordinator') {
      setEmail('coordinator@sitescan.demo');
      setPassword('CoordDemo!2026');
    } else {
      setEmail('admin@sitescan.demo');
      setPassword('AdminDemo!2026');
    }
  };

  return (
    <div className="surface-canvas grid min-h-screen w-full lg:grid-cols-12">
      {/* Left orbital imagery showcase */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="relative hidden overflow-hidden lg:col-span-7 lg:flex lg:flex-col lg:justify-between bg-[#080E1B] p-12"
      >
        <SafeImage
          src={LOGIN_BACKDROP}
          alt="High-altitude orbital view of coastal city grid at twilight"
          className="absolute inset-0 h-full w-full object-cover opacity-90"
        />
        <div
          className="absolute inset-0 bg-gradient-to-tr from-[#080E1B]/95 via-[#080E1B]/65 to-[#080E1B]/35"
          aria-hidden="true"
        />

        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10"
        >
          <div className="inline-flex items-center gap-2.5 text-[#F8FAFC]">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0E1E36]/90 border border-[#36D6F5]/40 text-[#36D6F5]">
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9" strokeLinecap="round" />
                <path d="M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9" strokeLinecap="round" />
                <path d="M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15" strokeLinecap="round" />
                <path d="M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15" strokeLinecap="round" />
                <rect x="8.5" y="8.5" width="7" height="7" rx="1" />
              </svg>
            </div>
            <span className="font-display text-lg font-semibold tracking-tight">SiteScan-AI</span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 max-w-xl"
        >
          <h1 className="font-display text-4xl font-semibold leading-[1.15] tracking-tight text-[#F8FAFC]">
            Post-disaster satellite analysis for emergency coordination.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#CBD5E1]">
            Compare pre-event and post-event imagery, inspect building-level damage classifications,
            rank priority response sectors, and export transparent field reports.
          </p>

          <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#94A3B8]">
            <span>Pixel-coordinate polygon review</span>
            <span aria-hidden="true">·</span>
            <span>Transparent Demo Mode labeling</span>
            <span aria-hidden="true">·</span>
            <span>Human-in-the-loop workflow</span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.28 }}
          className="relative z-10 flex items-center gap-2.5 text-xs text-[#94A3B8] max-w-xl"
        >
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#36D6F5]" />
          <span>{GROUND_VERIFICATION_DISCLAIMER}</span>
        </motion.div>
      </motion.div>

      {/* Right form column */}
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:col-span-5 lg:px-14 surface-secondary">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto w-full max-w-md"
        >
          <div className="mb-8 lg:hidden">
            <BrandMark />
          </div>

          <h2 className="font-display text-2xl font-semibold tracking-tight text-primary-token">
            {mode === 'login' ? 'Sign in to workspace' : 'Create coordinator account'}
          </h2>
          <p className="mt-1.5 text-sm text-muted-token">
            {mode === 'login'
              ? 'Access saved damage assessments, priority zones, and reporting tools.'
              : 'Register for local coordination access. Admin roles are provisioned separately.'}
          </p>

          {staticDemo && (
            <div className="mt-4 rounded-lg border border-[#36D6F5]/30 bg-[#36D6F5]/10 px-3.5 py-2.5 text-xs text-sky-900 dark:text-[#BAE6FD]">
              Live backend API was not detected on this host. Sign-in uses local browser Demo Mode with the demo accounts below.
            </div>
          )}

          {allowRegistration && (
            <div className="mt-6 flex gap-1 rounded-lg surface-elevated p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex-1 rounded-md py-2 text-xs font-medium transition-colors ${
                  mode === 'login'
                    ? 'surface-card text-primary-token shadow-sm'
                    : 'text-muted-token hover:text-primary-token'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`flex-1 rounded-md py-2 text-xs font-medium transition-colors ${
                  mode === 'register'
                    ? 'surface-card text-primary-token shadow-sm'
                    : 'text-muted-token hover:text-primary-token'
                }`}
              >
                Register
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            {mode === 'register' && (
              <>
                <div>
                  <label htmlFor="name" className="mb-1.5 block text-xs font-medium text-secondary-token">
                    Full Name
                  </label>
                  <input
                    id="name"
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Jordan Alvarez"
                    className="w-full rounded-lg border border-hairline surface-canvas px-3.5 py-2.5 text-sm text-primary-token placeholder:text-muted-token focus:border-[#36D6F5] focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label
                    htmlFor="organization"
                    className="mb-1.5 block text-xs font-medium text-secondary-token"
                  >
                    Organization (optional)
                  </label>
                  <input
                    id="organization"
                    type="text"
                    value={organization}
                    onChange={(e) => {
                      setOrganization(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Regional Relief Coordination"
                    className="w-full rounded-lg border border-hairline surface-canvas px-3.5 py-2.5 text-sm text-primary-token placeholder:text-muted-token focus:border-[#36D6F5] focus:outline-none"
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-secondary-token">
                Email Address
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="name@organization.org"
                className="w-full rounded-lg border border-hairline surface-canvas px-3.5 py-2.5 text-sm text-primary-token placeholder:text-muted-token focus:border-[#36D6F5] focus:outline-none"
                required
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-medium text-secondary-token"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
                  className="w-full rounded-lg border border-hairline surface-canvas px-3.5 py-2.5 pr-10 text-sm text-primary-token placeholder:text-muted-token focus:border-[#36D6F5] focus:outline-none"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-token hover:text-primary-token"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 text-secondary-token cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberEmail}
                  onChange={(e) => setRememberEmail(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-hairline accent-[#36D6F5]"
                />
                <span>Remember email</span>
              </label>
              <span className="text-muted-token">Session stored in memory</span>
            </div>

            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                  role="alert"
                  className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-[#FCA5A5]"
                >
                  {error}
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{mode === 'login' ? 'Signing in...' : 'Creating account...'}</span>
                </>
              ) : (
                <>
                  <span>{mode === 'login' ? 'Sign In' : 'Create Account'}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Clearly labeled local development demo accounts */}
          <div className="mt-8 border-t border-hairline pt-6">
            <p className="text-xs font-medium text-muted-token">
              Local Demo Accounts (Development Only)
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => fillDemo('coordinator')}
                className="surface-elevated card-interactive rounded-lg px-3 py-2.5 text-left"
              >
                <p className="text-xs font-semibold text-primary-token">Coordinator</p>
                <p className="mt-0.5 truncate font-mono text-[10px] text-muted-token">
                  coordinator@sitescan.demo
                </p>
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin')}
                className="surface-elevated card-interactive rounded-lg px-3 py-2.5 text-left"
              >
                <p className="text-xs font-semibold text-primary-token">Administrator</p>
                <p className="mt-0.5 truncate font-mono text-[10px] text-muted-token">
                  admin@sitescan.demo
                </p>
              </button>
            </div>
            <p className="mt-2.5 text-[11px] text-muted-token">
              Click either role to prefill credentials, then select Sign In.
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
