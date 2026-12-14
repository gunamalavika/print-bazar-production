'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { developerAdminApi } from '@/lib/developer-api';
import { DeveloperPortalHeader } from './_components/DeveloperPortalHeader';
import { RefreshCw, CheckCircle2, AlertTriangle, ShieldCheck, Activity, KeyRound, Layers } from 'lucide-react';

export default function DeveloperOverviewPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await developerAdminApi.getOverview();
      setData(res);
    } catch (e: any) {
      setError(e?.message || 'Failed to load Developer Overview');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const metrics = data?.metrics || {};

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      <DeveloperPortalHeader
        title="Developer Overview"
        subtitle="Real-time integration telemetry, active external applications, HMAC credentials, and API availability."
        action={
          <button
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#F4C41C] text-black text-xs font-extrabold hover:bg-[#e5b614] transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        }
      />

      {error && (
        <div className="mb-4 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Status & Origin Banner */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-2xl border border-zinc-200 p-4 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono uppercase text-zinc-500 font-bold">API Availability</div>
            <div className="text-lg font-black text-black mt-1 flex items-center gap-2">
              {data?.apiStatus === 'OPERATIONAL' ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-amber-600" />
              )}
              <span>{data?.apiStatus || (loading ? 'Loading...' : 'UNKNOWN')}</span>
            </div>
          </div>
          <span className="text-[10px] font-mono px-2 py-1 rounded bg-zinc-100 text-zinc-700 font-bold">
            v{data?.apiVersion || '1.0.0'}
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-zinc-200 p-4 md:col-span-2">
          <div className="text-[10px] font-mono uppercase text-zinc-500 font-bold">Active Integration Base URL</div>
          <div className="text-sm font-mono font-bold text-black mt-1 break-all">
            {data?.apiBaseUrl ? `${data.apiBaseUrl}/developer` : '—'}
          </div>
          <div className="flex flex-wrap gap-2 mt-2">
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
              HMAC-SHA256 Signed
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-100 text-zinc-700">
              Sandbox: {data?.sandboxIsolationAvailable ? 'Isolated DB Ready' : 'Disabled (No Isolated DB)'}
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-100 text-zinc-700">
              OTP Provider: {data?.otpProviderConfigured ? 'Configured' : 'Not Configured'}
            </span>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        {[
          { label: 'Registered Apps', value: metrics.totalApplications ?? 0, sub: `${metrics.activeApplications ?? 0} active`, icon: Layers },
          { label: 'Active Credentials', value: metrics.activeCredentials ?? 0, sub: 'AES-256-GCM encrypted', icon: KeyRound },
          { label: 'Requests (24h)', value: metrics.requestsLast24h ?? 0, sub: `${metrics.rateLimitHitsLast24h ?? 0} rate-limited`, icon: Activity },
          { label: 'Error Rate (24h)', value: `${metrics.errorRatePercent ?? 0}%`, sub: `${metrics.errorsLast24h ?? 0} errors`, icon: AlertTriangle },
          { label: 'Avg Latency (24h)', value: `${metrics.avgLatencyMs ?? 0} ms`, sub: `Max ${metrics.maxLatencyMs ?? 0} ms`, icon: ShieldCheck },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="bg-white rounded-2xl border border-zinc-200 p-4">
              <div className="flex items-center justify-between text-zinc-500 mb-2">
                <span className="text-[10px] font-mono uppercase font-bold">{card.label}</span>
                <Icon className="h-4 w-4 text-black" />
              </div>
              <div className="text-2xl font-black text-black">{card.value}</div>
              <div className="text-[11px] text-zinc-500 mt-1">{card.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Recent Activity */}
      <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-black text-black">Recent Developer API Activity</h2>
            <p className="text-xs text-zinc-500">Latest authenticated requests and security events (zero secrets logged)</p>
          </div>
          <Link
            href="/admin/developers/logs"
            className="text-xs font-bold text-black underline hover:text-zinc-700"
          >
            View All Logs
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-mono uppercase text-zinc-500">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Application</th>
                <th className="px-4 py-3">Operation / Endpoint</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Latency</th>
                <th className="px-4 py-3">Request ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {(data?.recentActivity || []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-zinc-500">
                    No developer API requests recorded yet. Register an application and generate credentials to begin.
                  </td>
                </tr>
              ) : (
                (data.recentActivity || []).map((log: any) => (
                  <tr key={log.id} className="hover:bg-zinc-50">
                    <td className="px-4 py-3 font-mono text-[11px] text-zinc-600">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-bold text-black">
                      {log.application?.name || 'Unauthenticated'}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">
                      <span className="font-bold mr-1.5">{log.method}</span>
                      <span>{log.path}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                          log.httpStatus < 300
                            ? 'bg-emerald-100 text-emerald-800'
                            : log.httpStatus === 429
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {log.httpStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">{log.latencyMs} ms</td>
                    <td className="px-4 py-3 font-mono text-[10px] text-zinc-500">{log.requestId}</td>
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
