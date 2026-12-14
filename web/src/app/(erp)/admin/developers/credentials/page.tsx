'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { developerAdminApi } from '@/lib/developer-api';
import { DeveloperPortalHeader } from '../_components/DeveloperPortalHeader';
import { KeyRound, RotateCw, Trash2, Copy, Check, ShieldAlert } from 'lucide-react';

export default function DeveloperCredentialsPage() {
  const [apps, setApps] = useState<any[]>([]);
  const [credentials, setCredentials] = useState<any[]>([]);
  const [selectedAppId, setSelectedAppId] = useState('');
  const [keyName, setKeyName] = useState('Primary Integration Key');
  const [expiresAt, setExpiresAt] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [generatedBundle, setGeneratedBundle] = useState<any>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [appList, credList] = await Promise.all([
        developerAdminApi.listApplications(),
        developerAdminApi.listCredentials(),
      ]);
      setApps(Array.isArray(appList) ? appList : []);
      setCredentials(Array.isArray(credList) ? credList : []);
      if (!selectedAppId && Array.isArray(appList) && appList.length > 0) {
        const firstActive = appList.find((a: any) => a.status === 'ACTIVE');
        if (firstActive) setSelectedAppId(firstActive.id);
      }
    } catch (e: any) {
      setError(e?.message || 'Failed to load credentials');
    } finally {
      setLoading(false);
    }
  }, [selectedAppId]);

  useEffect(() => {
    load();
  }, [load]);

  const copyText = async (label: string, val: string) => {
    await navigator.clipboard.writeText(val);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 1800);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppId) return;
    setError(null);
    try {
      const res = await developerAdminApi.generateCredential(selectedAppId, {
        name: keyName || 'Primary Key',
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined,
      });
      setGeneratedBundle(res);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Failed to generate API credential');
    }
  };

  const handleRotate = async (credentialId: string) => {
    setError(null);
    try {
      const res = await developerAdminApi.rotateCredential(credentialId, { revokePrevious: true });
      setGeneratedBundle(res);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Failed to rotate credential');
    }
  };

  const handleRevoke = async (credentialId: string) => {
    setError(null);
    try {
      await developerAdminApi.revokeCredential(credentialId);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Failed to revoke credential');
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      <DeveloperPortalHeader
        title="API Credentials"
        subtitle="Generate AES-256-GCM encrypted HMAC credentials, display one-time secrets securely, rotate, or revoke immediately."
      />

      {error && (
        <div className="mb-4 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
          {error}
        </div>
      )}

      {/* One-Time Secret Display Banner */}
      {generatedBundle && (
        <div className="mb-6 bg-[#111111] text-white rounded-2xl p-5 border-2 border-[#F4C41C] space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-2 text-[#F4C41C]">
              <ShieldAlert className="h-5 w-5" />
              <span className="text-sm font-black">One-Time Integration Credentials — Save Now</span>
            </div>
            <button
              onClick={() => setGeneratedBundle(null)}
              className="text-xs font-bold text-zinc-400 hover:text-white"
            >
              Dismiss
            </button>
          </div>
          <p className="text-xs text-zinc-300">{generatedBundle.notice}</p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              { key: 'base', label: 'API Base URL', val: generatedBundle.integrationConfig?.apiBaseUrl },
              { key: 'key', label: 'API Key (X-API-Key)', val: generatedBundle.integrationConfig?.apiKey },
              { key: 'secret', label: 'API Secret (HMAC Key)', val: generatedBundle.integrationConfig?.apiSecret },
            ].map((item) => (
              <div key={item.key} className="bg-zinc-900 rounded-xl p-3 border border-zinc-700">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-mono uppercase text-zinc-400">{item.label}</span>
                  <button
                    onClick={() => copyText(item.key, item.val || '')}
                    className="inline-flex items-center gap-1 text-[10px] font-bold text-[#F4C41C]"
                  >
                    {copiedField === item.key ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedField === item.key ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <div className="font-mono text-xs break-all text-white">{item.val}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Generate Credential Form */}
      <form
        onSubmit={handleGenerate}
        className="bg-white rounded-2xl border border-zinc-200 p-5 mb-6 grid grid-cols-1 md:grid-cols-4 gap-4 items-end"
      >
        <div>
          <label className="block text-xs font-bold text-black mb-1">Target Application</label>
          <select
            required
            value={selectedAppId}
            onChange={(e) => setSelectedAppId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs bg-white"
          >
            <option value="">Select active application...</option>
            {apps
              .filter((a) => a.status === 'ACTIVE')
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.environment})
                </option>
              ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold text-black mb-1">Credential Label</label>
          <input
            value={keyName}
            onChange={(e) => setKeyName(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-black mb-1">Optional Expiration</label>
          <input
            type="date"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs"
          />
        </div>
        <button
          type="submit"
          disabled={!selectedAppId}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#111111] text-[#F4C41C] text-xs font-extrabold hover:bg-zinc-800 disabled:opacity-50"
        >
          <KeyRound className="h-4 w-4" />
          <span>Generate Key & Secret</span>
        </button>
      </form>

      {/* Credentials Table */}
      <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-mono uppercase text-zinc-500">
              <tr>
                <th className="px-4 py-3">Application</th>
                <th className="px-4 py-3">Key Label & Prefix</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Expires</th>
                <th className="px-4 py-3">Last Used</th>
                <th className="px-4 py-3 text-right">Lifecycle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-zinc-500">Loading credentials...</td>
                </tr>
              ) : credentials.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-zinc-500">No API credentials generated yet.</td>
                </tr>
              ) : (
                credentials.map((cred) => (
                  <tr key={cred.id} className="hover:bg-zinc-50">
                    <td className="px-4 py-3 font-bold text-black">{cred.application?.name || cred.applicationId}</td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-black">{cred.name}</div>
                      <div className="font-mono text-[11px] text-zinc-500">{cred.keyPrefix}••••••••••••</div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                          cred.status === 'ACTIVE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : cred.status === 'ROTATED'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {cred.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">
                      {cred.expiresAt ? new Date(cred.expiresAt).toLocaleDateString() : 'No expiry'}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-zinc-600">
                      {cred.lastUsedAt ? new Date(cred.lastUsedAt).toLocaleString() : 'Never'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {cred.status === 'ACTIVE' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => handleRotate(cred.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-300 text-[11px] font-bold hover:bg-zinc-100"
                          >
                            <RotateCw className="h-3 w-3" />
                            <span>Rotate</span>
                          </button>
                          <button
                            onClick={() => handleRevoke(cred.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 text-rose-700 text-[11px] font-bold hover:bg-rose-50"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Revoke</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-[10px] font-mono text-zinc-400">Inactive</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
