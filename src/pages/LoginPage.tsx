import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ExternalLink, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { AuthFlowError, useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ApiError, isStaticDemoMode, subscribeStaticDemoMode } from '../services/api';
import { FIREBASE_CONSOLE_AUTH_URL } from '../services/firebase';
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
  const { login, register, loginWithGoogle, sendPasswordReset, isAuthenticated } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = resolveSafeRedirect((location.state as { from?: unknown } | null)?.from);

  const [mode, setMode] = useState<'login' | 'register'>('login');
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
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [errorCode, setErrorCode] = useState<string>('');
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [staticDemo, setStaticDemo] = useState(() => isStaticDemoMode());

  useEffect(() => {
    if (isAuthenticated) navigate(redirectTarget, { replace: true });
  }, [isAuthenticated, navigate, redirectTarget]);

  useEffect(() => {
    return subscribeStaticDemoMode((active) => setStaticDemo(active));
  }, []);

  const clearFeedback = () => {
    if (error) setError(null);
    if (errorStatus !== null) setErrorStatus(null);
    if (errorCode) setErrorCode('');
    if (resetNotice) setResetNotice(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setErrorStatus(null);
    setErrorCode('');
    setResetNotice(null);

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
        notify('Welcome back', 'Signed in to SiteScan-AI workspace.', 'success');
      } else {
        const res = await register({
          name: name.trim(),
          email: trimmedEmail,
          password,
          organization,
        });
        notify(
          'Account created',
          res.verificationSent
            ? 'Verification email sent. Check your inbox to enable cloud saves.'
            : isStaticDemoMode()
            ? 'Saved in this browser (Local Demo Mode). Enable Email/Password in Firebase Console for cross-device cloud sync.'
            : res.backendFallback
            ? 'Account created and signed in via SiteScan-AI backend.'
            : 'Welcome to SiteScan-AI.',
          'success'
        );
      }
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      if (err instanceof AuthFlowError) {
        setError(err.message);
        setErrorStatus(err.status);
        setErrorCode(err.code);
      } else if (err instanceof ApiError) {
        setError(err.message);
        setErrorStatus(err.status);
      } else {
        setError('Unable to authenticate right now. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setErrorStatus(null);
    setErrorCode('');
    setResetNotice(null);
    setGoogleLoading(true);
    try {
      await loginWithGoogle();
      notify('Welcome to SiteScan-AI', 'Signed in with Google.', 'success');
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      if (err instanceof AuthFlowError) {
        setError(err.message);
        setErrorStatus(err.status);
        setErrorCode(err.code);
      } else {
        setError('Unable to sign in with Google right now.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Enter your email address first to send a password reset link.');
      return;
    }
    setError(null);
    setErrorCode('');
    setResetNotice(null);
    setResetLoading(true);
    try {
      await sendPasswordReset(trimmedEmail);
      setResetNotice('Password reset link sent. Check your inbox and spam folder.');
    } catch (err) {
      if (err instanceof AuthFlowError) {
        setError(err.message);
        setErrorCode(err.code);
      } else {
        setError('Could not send password reset email right now.');
      }
    } finally {
      setResetLoading(false);
    }
  };

  const switchToRegisterWithEmail = () => {
    setMode('register');
    clearFeedback();
  };

  const fillDemo = (role: 'coordinator' | 'admin') => {
    setMode('login');
    clearFeedback();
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
            <span>Firebase Auth &amp; Firestore</span>
            <span aria-hidden="true">·</span>
            <span>Pixel-coordinate polygon review</span>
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
      <div className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:col-span-5 lg:px-14 surface-secondary">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto w-full max-w-md"
        >
          <div className="mb-7 lg:hidden">
            <BrandMark />
          </div>

          <h2 className="font-display text-2xl font-semibold tracking-tight text-primary-token">
            {mode === 'login' ? 'Sign in to workspace' : 'Create your account'}
          </h2>
          <p className="mt-1.5 text-sm text-muted-token">
            {mode === 'login'
              ? 'Sign in with Google, your registered email account, or a demo role below.'
              : 'Register with any valid email and an 8+ character password.'}
          </p>

          {staticDemo && (
            <div className="mt-4 rounded-lg border border-[#36D6F5]/30 bg-[#36D6F5]/10 px-3.5 py-2.5 text-xs text-sky-900 dark:text-[#BAE6FD]">
              Static preview host detected: email accounts are saved securely in this browser with PBKDF2 hashing. For cloud sync across devices, click <strong>Continue with Google</strong> or enable Email/Password in Firebase Console.
            </div>
          )}

          {/* Google Sign-In (works immediately out of the box) */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={googleLoading || loading}
            className="mt-5 flex w-full items-center justify-center gap-2.5 rounded-lg border border-hairline surface-elevated px-4 py-2.5 text-sm font-medium text-primary-token transition-colors hover:border-[#36D6F5]/50 disabled:opacity-60"
          >
            {googleLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
            )}
            <span>Continue with Google</span>
          </button>

          <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-wider text-muted-token">
            <span className="h-px flex-1 bg-[var(--border-subtle)]" />
            <span>or use email</span>
            <span className="h-px flex-1 bg-[var(--border-subtle)]" />
          </div>

          <div className="flex gap-1 rounded-lg surface-elevated p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                clearFeedback();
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
                clearFeedback();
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

          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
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
                      clearFeedback();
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
                      clearFeedback();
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
                  clearFeedback();
                }}
                placeholder="name@organization.org"
                className="w-full rounded-lg border border-hairline surface-canvas px-3.5 py-2.5 text-sm text-primary-token placeholder:text-muted-token focus:border-[#36D6F5] focus:outline-none"
                required
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="block text-xs font-medium text-secondary-token"
                >
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => void handlePasswordReset()}
                    disabled={resetLoading}
                    className="text-[11px] font-medium text-[#0284C7] hover:underline dark:text-[#36D6F5] disabled:opacity-50"
                  >
                    {resetLoading ? 'Sending...' : 'Forgot password?'}
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearFeedback();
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
              <span className="text-muted-token">Backed by Firebase Auth</span>
            </div>

            <AnimatePresence>
              {resetNotice && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="rounded-lg border border-[#22C55E]/40 bg-[#22C55E]/10 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-[#86EFAC]"
                >
                  {resetNotice}
                </motion.div>
              )}
            </AnimatePresence>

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
                  <p className="font-medium leading-relaxed">{error}</p>
                  {(errorCode === 'auth/operation-not-allowed' || errorStatus === 503) && (
                    <a
                      href={FIREBASE_CONSOLE_AUTH_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center gap-1 font-semibold text-[#0284C7] hover:underline dark:text-[#36D6F5]"
                    >
                      <span>Open Firebase Console Authentication Providers</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {mode === 'login' && errorStatus === 401 && errorCode !== 'auth/operation-not-allowed' && (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#EF4444]/20 pt-2 text-[11px] text-secondary-token">
                      <span>New email? Register first to create your account.</span>
                      <button
                        type="button"
                        onClick={switchToRegisterWithEmail}
                        className="inline-flex items-center gap-1 font-semibold text-[#0284C7] hover:underline dark:text-[#36D6F5] whitespace-nowrap"
                      >
                        <span>Register this email</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="submit"
              disabled={loading || googleLoading}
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
          <div className="mt-7 border-t border-hairline pt-5">
            <p className="text-xs font-medium text-muted-token">
              Quick Demo Roles (No Sign-Up Required)
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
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
          </div>
        </motion.div>
      </div>
    </div>
  );
}
