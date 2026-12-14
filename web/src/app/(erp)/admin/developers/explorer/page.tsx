'use client';

import React, { useEffect, useState } from 'react';
import { developerAdminApi } from '@/lib/developer-api';
import { DeveloperPortalHeader } from '../_components/DeveloperPortalHeader';
import { Play, ShieldCheck } from 'lucide-react';

export default function DeveloperExplorerPage() {
  const [docs, setDocs] = useState<any>(null);
  const [apps, setApps] = useState<any[]>([]);
  const [selectedOp, setSelectedOp] = useState('listCatalogCategories');
  const [selectedAppId, setSelectedAppId] = useState('');
  const [pathParamValue, setPathParamValue] = useState('');
  const [bodyJson, setBodyJson] = useState('{}');
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    Promise.all([developerAdminApi.getDocsBundle(), developerAdminApi.listApplications()])
      .then(([d, a]) => {
        setDocs(d);
        setApps(Array.isArray(a) ? a : []);
      })
      .catch((e) => setError(e?.message || 'Failed to initialize Explorer'));
  }, []);

  const capabilities = docs?.capabilities || [];
  const activeCap = capabilities.find((c: any) => c.operationId === selectedOp);

  const handleSelectOp = (opId: string) => {
    setSelectedOp(opId);
    setResult(null);
    setError(null);
    if (opId === 'calculateDynamicQuote') {
      setBodyJson(
        JSON.stringify(
          {
            productId: 'seed-premium-business-cards',
            quantity: 1000,
            fieldValues: { paper_stock: '350_gsm_art_card' },
            shippingPincode: '560001',
            deliveryMethod: 'COURIER',
          },
          null,
          2,
        ),
      );
    } else if (opId === 'checkShippingServiceability') {
      setBodyJson(JSON.stringify({ pincode: '560001' }, null, 2));
    } else if (opId === 'estimateShipping') {
      setBodyJson(
        JSON.stringify({ productId: 'seed-premium-business-cards', quantity: 1000, destinationPincode: '560001', deliveryMethod: 'COURIER' }, null, 2),
      );
    } else if (opId === 'validateCatalogOptions') {
      setBodyJson(
        JSON.stringify({ productId: 'seed-premium-business-cards', fieldValues: { paper_stock: '350_gsm_art_card' } }, null, 2),
      );
    } else {
      setBodyJson('{}');
    }
  };

  const handleExecute = async () => {
    setRunning(true);
    setError(null);
    setResult(null);
    try {
      const parsedBody = bodyJson.trim() ? JSON.parse(bodyJson) : {};
      const pathParams: Record<string, string> = {};
      if (activeCap?.path?.includes('{id}')) pathParams.id = pathParamValue || 'seed-premium-business-cards';
      if (activeCap?.path?.includes('{productId}')) pathParams.productId = pathParamValue || 'seed-premium-business-cards';

      const res = await developerAdminApi.executeExplorer({
        operationId: selectedOp,
        applicationId: selectedAppId || undefined,
        pathParams,
        body: activeCap?.method === 'POST' ? parsedBody : undefined,
      });
      setResult(res);
    } catch (e: any) {
      setError(e?.message || 'Explorer execution failed');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      <DeveloperPortalHeader
        title="API Explorer"
        subtitle="Backend-mediated interactive testing. Production API secrets are never exposed in browser storage or bundles."
      />

      <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 flex-shrink-0" />
        <span>
          Tests execute server-side through your authenticated Admin session using read-only/non-mutating facades. No HMAC secrets are transmitted to the browser.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-2 max-h-[650px] overflow-y-auto">
          <div className="text-[10px] font-mono uppercase text-zinc-500 font-bold px-2">Endpoints</div>
          {capabilities.map((cap: any) => (
            <button
              key={cap.operationId}
              onClick={() => handleSelectOp(cap.operationId)}
              className={`w-full text-left p-2.5 rounded-xl border transition-all ${
                selectedOp === cap.operationId
                  ? 'bg-[#F4C41C]/20 border-[#111111]'
                  : 'bg-white border-zinc-100 hover:bg-zinc-50'
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${
                    cap.method === 'GET' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
                  }`}
                >
                  {cap.method}
                </span>
                <span className="text-xs font-bold text-black truncate">{cap.name}</span>
              </div>
              <div className="font-mono text-[10px] text-zinc-500 mt-1 truncate">{cap.path}</div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-black text-black">{activeCap?.name || selectedOp}</div>
                <div className="font-mono text-xs text-zinc-600">{activeCap?.method} {activeCap?.path}</div>
              </div>
              <div className="flex flex-wrap gap-1">
                {(activeCap?.requiredScopes || []).map((s: string) => (
                  <span key={s} className="px-2 py-0.5 rounded bg-zinc-900 text-[#F4C41C] font-mono text-[10px] font-bold">
                    {s}
                  </span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-black mb-1">Simulate Application Scopes (Optional)</label>
                <select
                  value={selectedAppId}
                  onChange={(e) => setSelectedAppId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs bg-white"
                >
                  <option value="">All Scopes (Admin Explorer)</option>
                  {apps.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
              {(activeCap?.path?.includes('{id}') || activeCap?.path?.includes('{productId}')) && (
                <div>
                  <label className="block text-xs font-bold text-black mb-1">Product ID / Slug</label>
                  <input
                    value={pathParamValue}
                    onChange={(e) => setPathParamValue(e.target.value)}
                    placeholder="seed-premium-business-cards"
                    className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs font-mono"
                  />
                </div>
              )}
            </div>

            {activeCap?.method === 'POST' && (
              <div>
                <label className="block text-xs font-bold text-black mb-1">Request JSON Body</label>
                <textarea
                  rows={8}
                  value={bodyJson}
                  onChange={(e) => setBodyJson(e.target.value)}
                  className="w-full p-3 rounded-xl border border-zinc-300 font-mono text-xs bg-zinc-50"
                />
              </div>
            )}

            <button
              onClick={handleExecute}
              disabled={running}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#111111] text-[#F4C41C] text-xs font-extrabold hover:bg-zinc-800"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{running ? 'Executing...' : 'Run Sanitized Test'}</span>
            </button>
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-mono">
              {error}
            </div>
          )}

          {result && (
            <div className="bg-[#111111] text-white rounded-2xl p-5 border border-zinc-800">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-mono font-bold text-[#F4C41C]">
                  HTTP {result.httpStatus} • {result.latencyMs} ms
                </span>
                <span className="text-[10px] font-mono text-zinc-400">{result.executedAt}</span>
              </div>
              <pre className="text-[11px] font-mono overflow-x-auto max-h-[420px] text-emerald-300">
                {JSON.stringify(result.response, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
