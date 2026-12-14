'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { developerAdminApi, DEVELOPER_WEBHOOK_EVENTS_LIST } from '@/lib/developer-api';
import { DeveloperPortalHeader } from '../_components/DeveloperPortalHeader';
import { Plus, Trash2, Copy, Check, ShieldAlert, RefreshCw } from 'lucide-react';

export default function DeveloperWebhooksPage() {
  const [apps, setApps] = useState<any[]>([]);
  const [webhooks, setWebhooks] = useState<any[]>([]);
  const [deliveries, setDeliveries] = useState<any>({ data: [], meta: { total: 0 } });
  const [selectedAppId, setSelectedAppId] = useState('');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [events, setEvents] = useState<string[]>(['order.created', 'payment.confirmed', 'order.dispatched']);
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [appList, whRes, delRes] = await Promise.all([
        developerAdminApi.listApplications(),
        developerAdminApi.listWebhooks(),
        developerAdminApi.listWebhookDeliveries({ limit: 25 }),
      ]);
      setApps(Array.isArray(appList) ? appList : []);
      setWebhooks(whRes?.data || []);
      setDeliveries(delRes || { data: [], meta: { total: 0 } });
      if (!selectedAppId && Array.isArray(appList) && appList.length > 0) {
        const firstActive = appList.find((a: any) => a.status === 'ACTIVE');
        if (firstActive) setSelectedAppId(firstActive.id);
      }
    } catch (e: any) {
      setError(e?.message || 'Failed to load webhooks');
    } finally {
      setLoading(false);
    }
  }, [selectedAppId]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleEvent = (evt: string) => {
    setEvents((prev) => (prev.includes(evt) ? prev.filter((e) => e !== evt) : [...prev, evt]));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppId || !url || events.length === 0) return;
    setError(null);
    try {
      const res = await developerAdminApi.createWebhook(selectedAppId, { url, description, events });
      setCreatedSecret(res.oneTimeSigningSecret);
      setUrl('');
      setDescription('');
      await load();
    } catch (err: any) {
      setError(err?.message || 'Failed to register webhook');
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      await developerAdminApi.deleteWebhook(id);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Failed to delete webhook');
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      <DeveloperPortalHeader
        title="Webhooks & Event Automation"
        subtitle="Configure SSRF-validated HTTPS webhook subscriptions with HMAC-SHA256 signed payloads and durable retries."
        action={
          <button
            onClick={load}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#F4C41C] text-black text-xs font-extrabold"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        }
      />

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
          {error}
        </div>
      )}

      {createdSecret && (
        <div className="bg-[#111111] text-white rounded-2xl p-5 border-2 border-[#F4C41C] space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[#F4C41C]">
              <ShieldAlert className="h-5 w-5" />
              <span className="text-sm font-black">One-Time Webhook Signing Secret — Save Now</span>
            </div>
            <button onClick={() => setCreatedSecret(null)} className="text-xs text-zinc-400 hover:text-white">
              Dismiss
            </button>
          </div>
          <div className="flex items-center justify-between bg-zinc-900 rounded-xl p-3 border border-zinc-700">
            <span className="font-mono text-xs break-all">{createdSecret}</span>
            <button
              onClick={async () => {
                await navigator.clipboard.writeText(createdSecret);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#F4C41C] ml-3"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Register Webhook Form */}
      <form onSubmit={handleCreate} className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-4">
        <div className="text-sm font-black text-black">Register Webhook Endpoint</div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-black mb-1">Application</label>
            <select
              required
              value={selectedAppId}
              onChange={(e) => setSelectedAppId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs bg-white"
            >
              <option value="">Select application...</option>
              {apps.filter((a) => a.status === 'ACTIVE').map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-black mb-1">HTTPS Destination URL *</label>
            <input
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://hooks.your-app.com/print-bazaar"
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-black mb-1">Description</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Order & dispatch notifications"
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-black mb-2">Subscribed Events</label>
          <div className="flex flex-wrap gap-2">
            {DEVELOPER_WEBHOOK_EVENTS_LIST.map((evt) => (
              <label
                key={evt}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-mono cursor-pointer ${
                  events.includes(evt) ? 'bg-[#F4C41C]/20 border-[#111111] font-bold' : 'bg-zinc-50 border-zinc-200'
                }`}
              >
                <input type="checkbox" checked={events.includes(evt)} onChange={() => toggleEvent(evt)} />
                <span>{evt}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!selectedAppId || !url || events.length === 0}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#111111] text-[#F4C41C] text-xs font-extrabold disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>Register Webhook</span>
          </button>
        </div>
      </form>

      {/* Subscriptions Table */}
      <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-zinc-200 font-black text-sm text-black">
          Active Webhook Subscriptions ({webhooks.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-mono uppercase text-zinc-500">
              <tr>
                <th className="px-4 py-3">Application</th>
                <th className="px-4 py-3">Endpoint URL</th>
                <th className="px-4 py-3">Events</th>
                <th className="px-4 py-3">Deliveries</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {webhooks.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-zinc-500">No webhook subscriptions configured yet.</td></tr>
              ) : (
                webhooks.map((wh) => (
                  <tr key={wh.id} className="hover:bg-zinc-50">
                    <td className="px-4 py-3 font-bold text-black">{wh.application?.name || wh.applicationId}</td>
                    <td className="px-4 py-3 font-mono text-[11px]">{wh.url}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {(wh.events || []).map((e: string) => (
                          <span key={e} className="px-1.5 py-0.5 rounded bg-zinc-100 font-mono text-[10px]">{e}</span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono">{wh.totalDeliveries ?? 0}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleDelete(wh.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 text-rose-700 text-[11px] font-bold hover:bg-rose-50"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Delete</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delivery Logs Table */}
      <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-zinc-200 font-black text-sm text-black">
          Durable Webhook Delivery Logs ({deliveries.meta?.total || 0})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-mono uppercase text-zinc-500">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Destination</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Attempts</th>
                <th className="px-4 py-3">Last HTTP / Error</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {(deliveries.data || []).length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-zinc-500">No webhook deliveries recorded yet.</td></tr>
              ) : (
                deliveries.data.map((d: any) => (
                  <tr key={d.id}>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{new Date(d.createdAt).toLocaleString()}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] font-bold">{d.eventType}</td>
                    <td className="px-4 py-2.5 font-mono text-[10px] text-zinc-600">{d.subscription?.url || '—'}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                          d.status === 'DELIVERED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : d.status === 'RETRYING' || d.status === 'PENDING'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {d.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono">{d.attempts}/{d.maxAttempts}</td>
                    <td className="px-4 py-2.5 font-mono text-[10px] text-zinc-600">
                      {d.lastHttpStatus ? `HTTP ${d.lastHttpStatus}` : ''} {d.lastError || ''}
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
