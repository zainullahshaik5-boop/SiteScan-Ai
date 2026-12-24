import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { HealthStatus, UserPublic } from '../types/domain';
import { api } from '../services/api';

const DEFAULT_WORKSPACE_USER: UserPublic = {
  id: 'workspace',
  name: 'Operations Desk',
  email: 'workspace@sitescan.local',
  role: 'admin',
  organization: 'SiteScan-AI Humanitarian Coordination Hub',
  createdAt: new Date(0).toISOString(),
};

interface AuthContextValue {
  user: UserPublic;
  isAuthenticated: boolean;
  authReady: boolean;
  health: HealthStatus | null;
  refreshHealth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserPublic>(DEFAULT_WORKSPACE_USER);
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
    let active = true;
    void api
      .getSettings()
      .then((res) => {
        if (active && res.settings?.organizationName) {
          setUser((prev) => ({ ...prev, organization: res.settings.organizationName }));
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: true,
        authReady: true,
        health,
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
