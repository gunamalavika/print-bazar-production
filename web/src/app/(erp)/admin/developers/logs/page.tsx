'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { developerAdminApi } from '@/lib/developer-api';
import { DeveloperPortalHeader } from '../_components/DeveloperPortalHeader';
import { Search } from 'lucide-react';

export default function DeveloperLogsPage() {
  const [apps, setApps] = useState<any[]>([]);
  const [logsData, setLogsData] = useState<any>({ data: [], meta: { page: 1, totalPages: 1, total: 0 } });
  const [applicationId, setApplicationId] = useState('');
  const [endpoint, setEndpoint] = useState('');
  const [httpStatus, setHttpStatus] = useState('');
  const [requestId, setRequestId] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await developerAdminApi.listLogs({
        applicationId: applicationId || undefined,
        endpoint: endpoint || undefined,
        httpStatus: httpStatus ? Number(httpStatus) : undefined,
        requestId: requestId || undefined,
        page,
        limit: 25,
      });
      setLogsData(res);
    } finally {
      setLoading(false);
    }
  }, [applicationId, endpoint, httpStatus, requestId, page]);

  useEffect(() => {
    developerAdminApi.listApplications().then((res) => setApps(Array.isArray(res) ? res : [])).catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      <DeveloperPortalHeader
        title="Request Logs"
        subtitle="Paginated developer API audit logs. Secrets, signatures, OTP codes, and customer tokens are never recorded."
      />

      <div className="bg-white rounded-2xl border border-zinc-200 p-4 mb-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <select
          value={applicationId}
          onChange={(e) => { setApplicationId(e.target.value); setPage(1); }}
          className="px-3 py-2 rounded-xl border border-zinc-300 text-xs bg-white"
        >
          <option value="">All Applications</option>
          {apps.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </select>
        <input
          value={endpoint}
          onChange={(e) => { setEndpoint(e.target.value); setPage(1); }}
          placeholder="Filter endpoint path..."
          className="px-3 py-2 rounded-xl border border-zinc-300 text-xs"
        />
        <input
          value={httpStatus}
          onChange={(e) => { setHttpStatus(e.target.value); setPage(1); }}
          placeholder="HTTP Status (e.g. 200, 401)"
          className="px-3 py-2 rounded-xl border border-zinc-300 text-xs"
        />
        <input
          value={requestId}
          onChange={(e) => { setRequestId(e.target.value); setPage(1); }}
          placeholder="Request ID..."
          className="px-3 py-2 rounded-xl border border-zinc-300 text-xs font-mono"
        />
        <button
          onClick={load}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#111111] text-[#F4C41C] text-xs font-extrabold"
        >
          <Search className="h-3.5 w-3.5" />
          <span>Filter</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-mono uppercase text-zinc-500">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Request ID</th>
                <th className="px-4 py-3">Application</th>
                <th className="px-4 py-3">Endpoint</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Latency</th>
                <th className="px-4 py-3">Error Code</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-zinc-500">Loading logs...</td></tr>
              ) : (logsData.data || []).length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-zinc-500">No request logs match your filters.</td></tr>
              ) : (
                logsData.data.map((row: any) => (
                  <tr key={row.id} className="hover:bg-zinc-50">
                    <td className="px-4 py-2.5 font-mono text-[11px]">{new Date(row.createdAt).toLocaleString()}</td>
                    <td className="px-4 py-2.5 font-mono text-[10px] text-zinc-500">{row.requestId}</td>
                    <td className="px-4 py-2.5 font-bold">{row.application?.name || '—'}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{row.method} {row.path}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                          row.httpStatus < 300 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {row.httpStatus}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{row.latencyMs} ms</td>
                    <td className="px-4 py-2.5 font-mono text-[10px] text-rose-700">{row.errorCode || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-zinc-200 flex items-center justify-between text-xs">
          <span className="text-zinc-500">
            Page {logsData.meta?.page || 1} of {Math.max(1, logsData.meta?.totalPages || 1)} ({logsData.meta?.total || 0} total)
          </span>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1 rounded-lg border border-zinc-300 font-bold disabled:opacity-40"
            >
              Previous
            </button>
            <button
              disabled={page >= (logsData.meta?.totalPages || 1)}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1 rounded-lg border border-zinc-300 font-bold disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
