import React, { useEffect, useState } from 'react';
import { Moon, Play, Save, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { api, ApiError } from '../services/api';
import type { SystemSettings } from '../types/domain';
import { PageHeader, SkeletonBlock } from '../components/ui/Common';

export function SettingsPage() {
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();
  const { notify } = useToast();

  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    void api
      .getSettings()
      .then((res) => {
        if (active) setSettings(res.settings);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const isAdmin = user?.role === 'admin';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings || !isAdmin) return;
    setSaving(true);
    try {
      const res = await api.updateSettings(settings);
      setSettings(res.settings);
      notify('Settings saved', 'Workspace configuration updated.', 'success');
    } catch (err) {
      notify('Save failed', err instanceof ApiError ? err.message : 'Unable to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !settings) {
    return <SkeletonBlock className="h-[420px] w-full" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage appearance preferences, account profile, and administrator scoring parameters."
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          {/* Account Card */}
          <div className="surface-card rounded-xl p-6 space-y-3">
            <h2 className="font-display text-base font-semibold text-primary-token">
              Active Account
            </h2>
            <div className="text-sm space-y-1.5">
              <p className="font-medium text-primary-token">{user?.name}</p>
              <p className="font-mono text-xs text-muted-token">{user?.email}</p>
              <p className="text-xs text-secondary-token capitalize">
                Role: {user?.role} · {user?.organization}
              </p>
            </div>
          </div>

          {/* Theme Card */}
          <div className="surface-card rounded-xl p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-primary-token">Appearance</h2>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium transition-colors ${
                  theme === 'dark'
                    ? 'border-[#36D6F5] bg-accent-soft text-accent-token'
                    : 'border-hairline surface-elevated text-secondary-token'
                }`}
              >
                <Moon className="h-4 w-4" />
                <span>Dark Navy</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium transition-colors ${
                  theme === 'light'
                    ? 'border-[#0284C7] bg-accent-soft text-accent-token'
                    : 'border-hairline surface-elevated text-secondary-token'
                }`}
              >
                <Sun className="h-4 w-4" />
                <span>Light Slate</span>
              </button>
            </div>
            <div className="border-t border-hairline pt-4">
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('sitescan:replay-intro'))}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-hairline surface-elevated px-4 py-2.5 text-xs font-medium text-primary-token hover:border-[#36D6F5]/50 transition-colors"
              >
                <Play className="h-3.5 w-3.5 text-accent-token" />
                <span>Replay Opening Intro Animation</span>
              </button>
            </div>
          </div>
        </div>

        {/* Workspace & Priority Weights */}
        <form onSubmit={handleSave} className="surface-card space-y-5 rounded-xl p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-primary-token">
              Workspace & Scoring Configuration
            </h2>
            {!isAdmin && (
              <span className="text-xs text-muted-token">Admin role required to edit</span>
            )}
          </div>

          <div>
            <label htmlFor="org-name" className="mb-1.5 block text-xs font-medium text-secondary-token">
              Organization Name
            </label>
            <input
              id="org-name"
              type="text"
              disabled={!isAdmin}
              value={settings.organizationName}
              onChange={(e) => setSettings({ ...settings, organizationName: e.target.value })}
              className="w-full rounded-lg border border-hairline surface-canvas px-3.5 py-2.5 text-sm text-primary-token disabled:opacity-60"
            />
          </div>

          <label className="flex items-center justify-between rounded-lg surface-elevated px-4 py-3 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-primary-token">Allow Self-Registration</p>
              <p className="text-xs text-muted-token">
                Permit new coordinator accounts to register from the sign-in screen.
              </p>
            </div>
            <input
              type="checkbox"
              disabled={!isAdmin}
              checked={settings.allowRegistration}
              onChange={(e) =>
                setSettings({ ...settings, allowRegistration: e.target.checked })
              }
              className="h-4 w-4 accent-[#36D6F5]"
            />
          </label>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-medium text-secondary-token">Default Confidence Threshold</span>
              <span className="font-mono tabular-nums text-primary-token">
                {Math.round(settings.defaultConfidenceThreshold * 100)}%
              </span>
            </div>
            <input
              type="range"
              disabled={!isAdmin}
              min={0.3}
              max={0.95}
              step={0.05}
              value={settings.defaultConfidenceThreshold}
              onChange={(e) =>
                setSettings({ ...settings, defaultConfidenceThreshold: Number(e.target.value) })
              }
              className="w-full accent-[#36D6F5] disabled:opacity-60"
            />
          </div>

          <div className="border-t border-hairline pt-4">
            <h3 className="mb-3 text-xs font-semibold text-primary-token">
              Priority Zone Scoring Weights
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              {(
                [
                  { key: 'destroyed', label: 'Destroyed Multiplier' },
                  { key: 'majorDamage', label: 'Major Damage Multiplier' },
                  { key: 'minorDamage', label: 'Minor Damage Multiplier' },
                  { key: 'densityFactor', label: 'Density Factor' },
                ] as const
              ).map((field) => (
                <div key={field.key}>
                  <label
                    htmlFor={`w-${field.key}`}
                    className="mb-1 block text-xs text-muted-token"
                  >
                    {field.label}
                  </label>
                  <input
                    id={`w-${field.key}`}
                    type="number"
                    step="0.1"
                    min="0"
                    max="10"
                    disabled={!isAdmin}
                    value={settings.priorityWeights[field.key]}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        priorityWeights: {
                          ...settings.priorityWeights,
                          [field.key]: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full rounded-lg border border-hairline surface-canvas px-3 py-2 font-mono text-sm tabular-nums text-primary-token disabled:opacity-60"
                  />
                </div>
              ))}
            </div>
          </div>

          {isAdmin && (
            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                <span>{saving ? 'Saving...' : 'Save Configuration'}</span>
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
