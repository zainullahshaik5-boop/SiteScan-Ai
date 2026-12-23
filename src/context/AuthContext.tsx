import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import type { HealthStatus, UserPublic } from '../types/domain';
import {
  api,
  ApiError,
  setAuthToken,
  setFirebaseSessionActive,
  setUnauthorizedHandler,
} from '../services/api';
import { demoFallback } from '../services/demoFallback';
import {
  auth,
  googleProvider,
  mapFirebaseAuthError,
  syncUserProfileToFirestore,
  type FirestoreUserProfile,
} from '../services/firebase';

const DEMO_EMAILS = new Set(['coordinator@sitescan.demo', 'admin@sitescan.demo']);

// Cached once Firebase reports PASSWORD_LOGIN_DISABLED so we avoid noisy repeat 400 calls.
let firebasePasswordDisabled = false;

export class AuthFlowError extends ApiError {
  code: string;
  constructor(message: string, status: number, code = '') {
    super(message, status);
    this.name = 'AuthFlowError';
    this.code = code;
  }
}

interface AuthContextValue {
  user: UserPublic | null;
  isAuthenticated: boolean;
  authReady: boolean;
  authProvider: 'firebase' | 'backend' | null;
  emailVerified: boolean;
  health: HealthStatus | null;
  login: (email: string, password: string) => Promise<void>;
  register: (input: {
    name: string;
    email: string;
    password: string;
    organization?: string;
  }) => Promise<{ verificationSent: boolean; backendFallback: boolean }>;
  loginWithGoogle: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshVerification: () => Promise<boolean>;
  logout: () => Promise<void>;
  refreshHealth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function toUserPublicFromFirebase(
  fbUser: User,
  profile?: FirestoreUserProfile | null
): UserPublic {
  return {
    id: fbUser.uid,
    name:
      profile?.displayName ||
      fbUser.displayName ||
      fbUser.email?.split('@')[0] ||
      'Coordinator',
    email: (fbUser.email || '').toLowerCase(),
    role: profile?.role || 'coordinator',
    organization: profile?.organization || 'Partner Response Unit',
    createdAt: fbUser.metadata.creationTime || new Date().toISOString(),
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserPublic | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authProvider, setAuthProvider] = useState<'firebase' | 'backend' | null>(null);
  const [emailVerified, setEmailVerified] = useState(true);
  const [health, setHealth] = useState<HealthStatus | null>(null);

  const refreshHealth = useCallback(async () => {
    try {
      const status = await api.health();
      setHealth(status);
    } catch {
      setHealth(null);
    }
  }, []);

  useEffect(() => {
    void refreshHealth();
    const interval = window.setInterval(() => void refreshHealth(), 30000);
    return () => window.clearInterval(interval);
  }, [refreshHealth]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setAuthProvider(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  // Listen to Firebase Auth state changes (persists Google & verified email sessions across refreshes)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        setAuthToken(null);
        setFirebaseSessionActive(true);
        setEmailVerified(fbUser.emailVerified);
        const initialMapped = toUserPublicFromFirebase(fbUser);
        demoFallback.setExternalUser(initialMapped);
        setUser(initialMapped);
        setAuthProvider('firebase');
        setAuthReady(true);

        if (fbUser.emailVerified) {
          void syncUserProfileToFirestore(fbUser).then((profile) => {
            if (profile && auth.currentUser?.uid === fbUser.uid) {
              const synced = toUserPublicFromFirebase(fbUser, profile);
              demoFallback.setExternalUser(synced);
              setUser(synced);
            }
          });
        }
      } else {
        setFirebaseSessionActive(false);
        setAuthProvider((prev) => {
          if (prev === 'firebase') {
            setUser(null);
            demoFallback.setExternalUser(null);
            return null;
          }
          return prev;
        });
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  const loginViaBackend = useCallback(async (normalized: string, password: string) => {
    if (auth.currentUser) {
      await signOut(auth).catch(() => undefined);
    }
    setFirebaseSessionActive(false);
    const res = await api.login(normalized, password);
    setAuthToken(res.token);
    demoFallback.setExternalUser(res.user);
    setUser(res.user);
    setAuthProvider('backend');
    setEmailVerified(true);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const normalized = email.trim().toLowerCase();

      // Built-in local demo roles always use Express API (with static-host fallback)
      if (DEMO_EMAILS.has(normalized) || firebasePasswordDisabled) {
        await loginViaBackend(normalized, password);
        return;
      }

      // Custom emails try Firebase Auth first; fall back cleanly to Express backend if
      // Email/Password is not yet toggled on in Firebase Console or user registered on Express.
      try {
        const cred = await signInWithEmailAndPassword(auth, normalized, password);
        setAuthToken(null);
        setFirebaseSessionActive(true);
        setEmailVerified(cred.user.emailVerified);
        const mapped = toUserPublicFromFirebase(cred.user);
        demoFallback.setExternalUser(mapped);
        setUser(mapped);
        setAuthProvider('firebase');
        if (cred.user.emailVerified) {
          void syncUserProfileToFirestore(cred.user).then((profile) => {
            if (profile && auth.currentUser?.uid === cred.user.uid) {
              const synced = toUserPublicFromFirebase(cred.user, profile);
              demoFallback.setExternalUser(synced);
              setUser(synced);
            }
          });
        }
      } catch (err) {
        const mapped = mapFirebaseAuthError(err);
        if (mapped.code === 'auth/operation-not-allowed') {
          firebasePasswordDisabled = true;
          await loginViaBackend(normalized, password);
          return;
        }
        if (
          mapped.code === 'auth/invalid-credential' ||
          mapped.code === 'auth/user-not-found' ||
          mapped.code === 'auth/wrong-password'
        ) {
          // Also check real Express backend for accounts registered prior to enabling Firebase Email/Password
          try {
            await loginViaBackend(normalized, password);
            return;
          } catch (backendErr) {
            if (backendErr instanceof ApiError && backendErr.status === 503) {
              throw new AuthFlowError(backendErr.message, 503, mapped.code);
            }
            throw new AuthFlowError('Invalid email or password.', 401, mapped.code);
          }
        }
        throw new AuthFlowError(mapped.message, mapped.status, mapped.code);
      }
    },
    [loginViaBackend]
  );

  const register = useCallback(
    async (input: {
      name: string;
      email: string;
      password: string;
      organization?: string;
    }): Promise<{ verificationSent: boolean; backendFallback: boolean }> => {
      const normalized = input.email.trim().toLowerCase();

      const registerViaBackend = async () => {
        if (auth.currentUser) {
          await signOut(auth).catch(() => undefined);
        }
        setFirebaseSessionActive(false);
        const res = await api.register({
          name: input.name.trim(),
          email: normalized,
          password: input.password,
          organization: input.organization?.trim() || undefined,
        });
        setAuthToken(res.token);
        demoFallback.setExternalUser(res.user);
        setUser(res.user);
        setAuthProvider('backend');
        setEmailVerified(true);
        return { verificationSent: false, backendFallback: true };
      };

      if (firebasePasswordDisabled) {
        return await registerViaBackend();
      }

      try {
        const cred = await createUserWithEmailAndPassword(auth, normalized, input.password);
        await updateProfile(cred.user, { displayName: input.name.trim() });

        let verificationSent = false;
        try {
          await sendEmailVerification(cred.user);
          verificationSent = true;
        } catch {
          // Non-fatal if email delivery rate-limits
        }

        setAuthToken(null);
        setFirebaseSessionActive(true);
        setEmailVerified(cred.user.emailVerified);

        const mapped = toUserPublicFromFirebase(cred.user);
        mapped.name = input.name.trim();
        if (input.organization?.trim()) mapped.organization = input.organization.trim();
        demoFallback.setExternalUser(mapped);
        setUser(mapped);
        setAuthProvider('firebase');

        if (cred.user.emailVerified) {
          void syncUserProfileToFirestore(cred.user, {
            displayName: input.name.trim(),
            organization: input.organization?.trim(),
          });
        }
        return { verificationSent, backendFallback: false };
      } catch (err) {
        const mapped = mapFirebaseAuthError(err);
        if (mapped.code === 'auth/operation-not-allowed') {
          firebasePasswordDisabled = true;
          return await registerViaBackend();
        }
        throw new AuthFlowError(mapped.message, mapped.status, mapped.code);
      }
    },
    []
  );

  const loginWithGoogle = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setAuthToken(null);
      setFirebaseSessionActive(true);
      setEmailVerified(cred.user.emailVerified);
      const mapped = toUserPublicFromFirebase(cred.user);
      demoFallback.setExternalUser(mapped);
      setUser(mapped);
      setAuthProvider('firebase');
      void syncUserProfileToFirestore(cred.user).then((profile) => {
        if (profile && auth.currentUser?.uid === cred.user.uid) {
          const synced = toUserPublicFromFirebase(cred.user, profile);
          demoFallback.setExternalUser(synced);
          setUser(synced);
        }
      });
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      throw new AuthFlowError(mapped.message, mapped.status, mapped.code);
    }
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    const normalized = email.trim().toLowerCase();
    if (firebasePasswordDisabled) {
      throw new AuthFlowError(
        'Password reset emails require enabling Email/Password in Firebase Console, or sign in with Google.',
        400,
        'auth/operation-not-allowed'
      );
    }
    try {
      await sendPasswordResetEmail(auth, normalized);
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      if (mapped.code === 'auth/operation-not-allowed') {
        firebasePasswordDisabled = true;
      }
      throw new AuthFlowError(mapped.message, mapped.status, mapped.code);
    }
  }, []);

  const resendVerification = useCallback(async () => {
    if (!auth.currentUser) throw new AuthFlowError('No active Firebase session.', 401);
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      throw new AuthFlowError(mapped.message, mapped.status, mapped.code);
    }
  }, []);

  const refreshVerification = useCallback(async () => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    const verified = auth.currentUser.emailVerified;
    setEmailVerified(verified);
    if (verified) {
      const profile = await syncUserProfileToFirestore(auth.currentUser);
      const mapped = toUserPublicFromFirebase(auth.currentUser, profile);
      demoFallback.setExternalUser(mapped);
      setUser(mapped);
    }
    return verified;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (authProvider === 'firebase' || auth.currentUser) {
        await signOut(auth);
      } else {
        await api.logout();
      }
    } catch {
      // Clear local session regardless
    } finally {
      setAuthToken(null);
      setFirebaseSessionActive(false);
      demoFallback.setExternalUser(null);
      setUser(null);
      setAuthProvider(null);
      setEmailVerified(true);
    }
  }, [authProvider]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        authReady,
        authProvider,
        emailVerified,
        health,
        login,
        register,
        loginWithGoogle,
        sendPasswordReset,
        resendVerification,
        refreshVerification,
        logout,
        refreshHealth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
