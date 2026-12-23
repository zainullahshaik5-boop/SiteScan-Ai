import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { HealthStatus, UserPublic } from '../types/domain';
import { api, setAuthToken, setUnauthorizedHandler } from '../services/api';

interface AuthContextValue {
  user: UserPublic | null;
  isAuthenticated: boolean;
  health: HealthStatus | null;
  login: (email: string, password: string) => Promise<void>;
  register: (input: { name: string; email: string; password: string; organization?: string }) => Promise<void>;
  logout: () => Promise<void>;
  refreshHealth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserPublic | null>(null);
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
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.login(email, password);
    setAuthToken(res.token);
    setUser(res.user);
  }, []);

  const register = useCallback(
    async (input: { name: string; email: string; password: string; organization?: string }) => {
      const res = await api.register(input);
      setAuthToken(res.token);
      setUser(res.user);
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Clear local session regardless
    } finally {
      setAuthToken(null);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        health,
        login,
        register,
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
