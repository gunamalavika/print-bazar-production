'use client';

import React, { useEffect, useState } from 'react';
import { developerAdminApi } from '@/lib/developer-api';
import { DeveloperPortalHeader } from '../_components/DeveloperPortalHeader';
import { Save, Trash2 } from 'lucide-react';

export default function DeveloperSettingsPage() {
  const [settings, setSettings] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [cleanupRes, setCleanupRes] = useState<any>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    developerAdminApi.getSettings().then(setSettings).catch((e) => setError(e?.message || 'Failed to load settings'));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setMsg(null);
    setError(null);
    try {
      const updated = await developerAdminApi.updateSettings({
        integrationEnabled: Boolean(settings.integrationEnabled),
        defaultRateLimitPerMinute: Number(settings.defaultRateLimitPerMinute),
        defaultRateLimitPerDay: Number(settings.defaultRateLimitPerDay),
        logRetentionDays: Number(settings.logRetentionDays),
        timestampToleranceSeconds: Number(settings.timestampToleranceSeconds),
        requireHttpsInProduction: Boolean(settings.requireHttpsInProduction),
        otpEnabled: Boolean(settings.otpEnabled),
        otpExpirySeconds: Number(settings.otpExpirySeconds),
        otpMaxAttempts: Number(settings.otpMaxAttempts),
      });
      setSettings(updated);
      setMsg('Developer Platform security settings saved.');
    } catch (e: any) {
      setError(e?.message || 'Failed to update settings');
    } finally {
      setSaving(false);
    }
  };

  const handleCleanup = async () => {
    setError(null);
    try {
      const res = await developerAdminApi.runCleanup();
      setCleanupRes(res);
    } catch (e: any) {
      setError(e?.message || 'Cleanup failed');
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto">
      <DeveloperPortalHeader
        title="Developer Settings"
        subtitle="Global integration enablement, default rate limits, HMAC timestamp window, HTTPS policy, and bounded log retention."
      />

      {msg && <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">{msg}</div>}
      {error && <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">{error}</div>}

      {settings && (
        <form onSubmit={handleSave} className="bg-white rounded-2xl border border-zinc-200 p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex items-center justify-between p-3.5 rounded-xl bg-zinc-50 border border-zinc-200">
              <div>
                <div className="text-xs font-bold text-black">Enable Developer Integrations</div>
                <div className="text-[11px] text-zinc-500">Master kill-switch for all /api/v1/developer/* endpoints</div>
              </div>
              <input
                type="checkbox"
                checked={Boolean(settings.integrationEnabled)}
                onChange={(e) => setSettings({ ...settings, integrationEnabled: e.target.checked })}
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-xl bg-zinc-50 border border-zinc-200">
              <div>
                <div className="text-xs font-bold text-black">Require HTTPS in Production</div>
                <div className="text-[11px] text-zinc-500">Reject non-TLS requests when NODE_ENV=production</div>
              </div>
              <input
                type="checkbox"
                checked={Boolean(settings.requireHttpsInProduction)}
                onChange={(e) => setSettings({ ...settings, requireHttpsInProduction: e.target.checked })}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-black mb-1">Default Rate Limit / Min</label>
              <input
                type="number"
                value={settings.defaultRateLimitPerMinute}
                onChange={(e) => setSettings({ ...settings, defaultRateLimitPerMinute: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-black mb-1">Default Rate Limit / Day</label>
              <input
                type="number"
                value={settings.defaultRateLimitPerDay}
                onChange={(e) => setSettings({ ...settings, defaultRateLimitPerDay: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-black mb-1">Log Retention (Days)</label>
              <input
                type="number"
                min={1}
                max={365}
                value={settings.logRetentionDays}
                onChange={(e) => setSettings({ ...settings, logRetentionDays: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-black mb-1">Timestamp Window (±sec)</label>
              <input
                type="number"
                min={30}
                max={900}
                value={settings.timestampToleranceSeconds}
                onChange={(e) => setSettings({ ...settings, timestampToleranceSeconds: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-black mb-1">OTP Expiry (sec)</label>
              <input
                type="number"
                min={60}
                max={900}
                value={settings.otpExpirySeconds}
                onChange={(e) => setSettings({ ...settings, otpExpirySeconds: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-black mb-1">OTP Max Attempts</label>
              <input
                type="number"
                min={1}
                max={10}
                value={settings.otpMaxAttempts}
                onChange={(e) => setSettings({ ...settings, otpMaxAttempts: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-zinc-200 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleCleanup}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-zinc-300 text-xs font-bold hover:bg-zinc-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Run Bounded Cleanup Now</span>
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#111111] text-[#F4C41C] text-xs font-extrabold hover:bg-zinc-800"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Saving...' : 'Save Security Settings'}</span>
            </button>
          </div>

          {cleanupRes && (
            <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 font-mono text-[11px] text-zinc-700">
              Cleanup completed: {cleanupRes.deletedNonces} nonces, {cleanupRes.deletedChallenges} challenges,{' '}
              {cleanupRes.deletedSessions} sessions, {cleanupRes.deletedLogs} expired logs removed.
            </div>
          )}
        </form>
      )}
    </div>
  );
}
