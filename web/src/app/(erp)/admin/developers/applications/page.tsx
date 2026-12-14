'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { developerAdminApi, DEVELOPER_SCOPE_GROUPS } from '@/lib/developer-api';
import { DeveloperPortalHeader } from '../_components/DeveloperPortalHeader';
import { Plus, PauseCircle, PlayCircle, Ban, Edit3, X } from 'lucide-react';

export default function DeveloperApplicationsPage() {
  const [apps, setApps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState<any>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [environment, setEnvironment] = useState<'PRODUCTION' | 'SANDBOX'>('PRODUCTION');
  const [scopes, setScopes] = useState<string[]>([
    'categories:read',
    'products:read',
    'pricing:calculate',
    'shipping:calculate',
    'inventory:read',
    'store:read',
  ]);
  const [rateLimitPerMinute, setRateLimitPerMinute] = useState(60);
  const [rateLimitPerDay, setRateLimitPerDay] = useState(5000);
  const [ipAllowlistText, setIpAllowlistText] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await developerAdminApi.listApplications();
      setApps(Array.isArray(res) ? res : []);
    } catch (e: any) {
      setError(e?.message || 'Failed to load applications');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditingApp(null);
    setName('');
    setDescription('');
    setEnvironment('PRODUCTION');
    setScopes(['categories:read', 'products:read', 'pricing:calculate', 'shipping:calculate', 'inventory:read', 'store:read']);
    setRateLimitPerMinute(60);
    setRateLimitPerDay(5000);
    setIpAllowlistText('');
    setModalOpen(true);
  };

  const openEdit = (app: any) => {
    setEditingApp(app);
    setName(app.name || '');
    setDescription(app.description || '');
    setEnvironment(app.environment || 'PRODUCTION');
    setScopes(app.scopes || []);
    setRateLimitPerMinute(app.rateLimitPerMinute ?? 60);
    setRateLimitPerDay(app.rateLimitPerDay ?? 5000);
    setIpAllowlistText((app.ipAllowlist || []).join(', '));
    setModalOpen(true);
  };

  const toggleScope = (scope: string) => {
    setScopes((prev) => (prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]));
  };

  const toggleGroup = (groupScopes: string[]) => {
    const allSelected = groupScopes.every((s) => scopes.includes(s));
    if (allSelected) {
      setScopes((prev) => prev.filter((s) => !groupScopes.includes(s)));
    } else {
      setScopes((prev) => Array.from(new Set([...prev, ...groupScopes])));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const ipAllowlist = ipAllowlistText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      if (editingApp) {
        await developerAdminApi.updateApplication(editingApp.id, {
          name,
          description,
          scopes,
          rateLimitPerMinute: Number(rateLimitPerMinute),
          rateLimitPerDay: Number(rateLimitPerDay),
          ipAllowlist,
        });
      } else {
        await developerAdminApi.createApplication({
          name,
          description,
          environment,
          scopes,
          rateLimitPerMinute: Number(rateLimitPerMinute),
          rateLimitPerDay: Number(rateLimitPerDay),
          ipAllowlist,
        });
      }
      setModalOpen(false);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Failed to save application');
    } finally {
      setSaving(false);
    }
  };

  const handleAction = async (fn: () => Promise<any>) => {
    setError(null);
    try {
      await fn();
      await load();
    } catch (err: any) {
      setError(err?.message || 'Action failed');
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      <DeveloperPortalHeader
        title="External Applications"
        subtitle="Register, scope, rate-limit, suspend, and revoke external AI agents and backend integrations."
        action={
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F4C41C] text-black text-xs font-extrabold hover:bg-[#e5b614] transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>Register Application</span>
          </button>
        }
      />

      {error && (
        <div className="mb-4 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
          {error}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-mono uppercase text-zinc-500">
              <tr>
                <th className="px-4 py-3">Application</th>
                <th className="px-4 py-3">Env & Status</th>
                <th className="px-4 py-3">Assigned Scopes</th>
                <th className="px-4 py-3">Rate Limit</th>
                <th className="px-4 py-3">Last Used</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-zinc-500">Loading applications...</td>
                </tr>
              ) : apps.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-zinc-500">
                    No applications registered yet. Click &ldquo;Register Application&rdquo; to add your first integration.
                  </td>
                </tr>
              ) : (
                apps.map((app) => (
                  <tr key={app.id} className="hover:bg-zinc-50">
                    <td className="px-4 py-3">
                      <div className="font-black text-black">{app.name}</div>
                      <div className="text-[11px] text-zinc-500">{app.description || '—'}</div>
                      <div className="text-[10px] font-mono text-zinc-400 mt-0.5">
                        Created {new Date(app.createdAt).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="px-4 py-3 space-y-1">
                      <div>
                        <span className="px-2 py-0.5 rounded font-mono text-[10px] font-bold bg-zinc-900 text-[#F4C41C]">
                          {app.environment}
                        </span>
                      </div>
                      <div>
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                            app.status === 'ACTIVE'
                              ? 'bg-emerald-100 text-emerald-800'
                              : app.status === 'SUSPENDED'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {app.status}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {(app.scopes || []).map((s: string) => (
                          <span key={s} className="px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-800 font-mono text-[10px]">
                            {s}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">
                      <div>{app.rateLimitPerMinute}/min</div>
                      <div className="text-zinc-500">{app.rateLimitPerDay}/day</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-zinc-600">
                      {app.lastUsedAt ? new Date(app.lastUsedAt).toLocaleString() : 'Never'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => openEdit(app)}
                          className="p-1.5 rounded-lg border border-zinc-200 hover:bg-zinc-100"
                          title="Edit Application"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        {app.status === 'ACTIVE' && (
                          <button
                            onClick={() => handleAction(() => developerAdminApi.suspendApplication(app.id))}
                            className="p-1.5 rounded-lg border border-amber-200 text-amber-700 hover:bg-amber-50"
                            title="Suspend"
                          >
                            <PauseCircle className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {app.status === 'SUSPENDED' && (
                          <button
                            onClick={() => handleAction(() => developerAdminApi.activateApplication(app.id))}
                            className="p-1.5 rounded-lg border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                            title="Reactivate"
                          >
                            <PlayCircle className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {app.status !== 'REVOKED' && (
                          <button
                            onClick={() => handleAction(() => developerAdminApi.revokeApplication(app.id))}
                            className="p-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50"
                            title="Revoke Permanently"
                          >
                            <Ban className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 sm:p-6">
          <div className="bg-white rounded-2xl border border-zinc-200 max-w-5xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-black text-black">
                {editingApp ? `Edit ${editingApp.name}` : 'Register External Application'}
              </h2>
              <button onClick={() => setModalOpen(false)} className="p-1 rounded-lg hover:bg-zinc-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-black mb-1">Application Name *</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. NIJA Voice AI Agent"
                    className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-black mb-1">Environment</label>
                  <select
                    disabled={Boolean(editingApp)}
                    value={environment}
                    onChange={(e) => setEnvironment(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs bg-white"
                  >
                    <option value="PRODUCTION">PRODUCTION</option>
                    <option value="SANDBOX">SANDBOX (Requires Isolated DB)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-black mb-1">Description</label>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Purpose of this integration"
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-black mb-1">Rate Limit / Min</label>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={rateLimitPerMinute}
                    onChange={(e) => setRateLimitPerMinute(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-black mb-1">Rate Limit / Day</label>
                  <input
                    type="number"
                    min={10}
                    max={500000}
                    value={rateLimitPerDay}
                    onChange={(e) => setRateLimitPerDay(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-black mb-1">IP Allowlist (comma-sep)</label>
                  <input
                    value={ipAllowlistText}
                    onChange={(e) => setIpAllowlistText(e.target.value)}
                    placeholder="Optional e.g. 203.0.113.10"
                    className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold text-black">
                    Assigned API Scopes ({scopes.length} selected — Deny-by-Default)
                  </label>
                  <div className="flex items-center gap-1.5 text-[9px] font-mono">
                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">READ-ONLY</span>
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">CUSTOMER-SENSITIVE</span>
                    <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-bold">TRANSACTIONAL</span>
                  </div>
                </div>
                <div className="space-y-3">
                  {DEVELOPER_SCOPE_GROUPS.map((group) => {
                    const groupScopeIds = group.scopes.map((s) => s.scope);
                    const allSelected = groupScopeIds.every((s) => scopes.includes(s));
                    return (
                      <div key={group.id} className="rounded-xl border border-zinc-200 p-3 bg-zinc-50/50">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-black text-black">{group.label}</span>
                          <button
                            type="button"
                            onClick={() => toggleGroup(groupScopeIds)}
                            className="text-[10px] font-mono font-bold px-2 py-0.5 rounded border border-zinc-300 bg-white hover:bg-zinc-100"
                          >
                            {allSelected ? 'Clear Group' : 'Select Group'}
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                          {group.scopes.map((item) => (
                            <label
                              key={item.scope}
                              className={`flex items-start gap-2 p-2 rounded-lg border cursor-pointer ${
                                scopes.includes(item.scope)
                                  ? 'bg-[#F4C41C]/15 border-[#111111]'
                                  : 'bg-white border-zinc-200'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={scopes.includes(item.scope)}
                                onChange={() => toggleScope(item.scope)}
                                className="mt-0.5"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-mono text-[11px] font-bold text-black truncate">{item.scope}</span>
                                  <span
                                    className={`px-1 py-0.5 rounded font-mono text-[8px] font-bold flex-shrink-0 ${
                                      item.classification === 'READ_ONLY'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : item.classification === 'CUSTOMER_SENSITIVE'
                                          ? 'bg-amber-100 text-amber-800'
                                          : 'bg-rose-100 text-rose-800'
                                    }`}
                                  >
                                    {item.classification === 'READ_ONLY'
                                      ? 'READ'
                                      : item.classification === 'CUSTOMER_SENSITIVE'
                                        ? 'SENSITIVE'
                                        : 'TXN'}
                                  </span>
                                </div>
                                <div className="text-[10px] text-zinc-600 mt-0.5">{item.desc}</div>
                              </div>
                            </label>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-zinc-300 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#111111] text-[#F4C41C] text-xs font-extrabold hover:bg-zinc-800"
                >
                  {saving ? 'Saving...' : editingApp ? 'Save Changes' : 'Create Application'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
