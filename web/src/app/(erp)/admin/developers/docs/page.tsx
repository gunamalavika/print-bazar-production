'use client';

import React, { useEffect, useState } from 'react';
import { developerAdminApi } from '@/lib/developer-api';
import { DeveloperPortalHeader } from '../_components/DeveloperPortalHeader';
import { Download, Copy, Check } from 'lucide-react';

export default function DeveloperDocsPage() {
  const [bundle, setBundle] = useState<any>(null);
  const [activeSdk, setActiveSdk] = useState<'nodejs' | 'python' | 'curl'>('nodejs');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    developerAdminApi.getDocsBundle().then(setBundle).catch(() => {});
  }, []);

  const downloadJson = async (filename: string, fetcher: () => Promise<any>) => {
    const data = await fetcher();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyCode = async () => {
    const code = bundle?.sdkExamples?.[activeSdk] || '';
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      <DeveloperPortalHeader
        title="API Documentation & AI Tool Definitions"
        subtitle="HMAC-SHA256 signing specification, OpenAPI 3.0 contract, Postman collection, SDK connectors, and AI function schemas."
        action={
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => downloadJson('print-bazaar-developer-openapi-v1.json', developerAdminApi.getOpenApiSpec)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F4C41C] text-black text-xs font-extrabold"
            >
              <Download className="h-3.5 w-3.5" />
              <span>OpenAPI JSON</span>
            </button>
            <button
              onClick={() => downloadJson('print-bazaar-developer-postman-v1.json', developerAdminApi.getPostmanCollection)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-800 text-white text-xs font-bold border border-zinc-700"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Postman</span>
            </button>
            <button
              onClick={() => downloadJson('print-bazaar-ai-tools-v1.json', developerAdminApi.getAiTools)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-800 text-white text-xs font-bold border border-zinc-700"
            >
              <Download className="h-3.5 w-3.5" />
              <span>AI Tools JSON</span>
            </button>
          </div>
        }
      />

      {/* Signing Specification */}
      <div className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-3">
        <h2 className="text-sm font-black text-black">HMAC-SHA256 Canonical Request Signing</h2>
        <div className="bg-zinc-900 text-[#F4C41C] rounded-xl p-4 font-mono text-xs overflow-x-auto">
          {bundle?.canonicalSigningSpec?.canonicalFormat ||
            'HTTP_METHOD + "\\n" + REQUEST_PATH + "\\n" + SORTED_QUERY_STRING + "\\n" + X_TIMESTAMP + "\\n" + X_NONCE + "\\n" + SHA256_HEX(RAW_BODY)'}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {Object.entries(bundle?.canonicalSigningSpec?.headers || {}).map(([k, v]: any) => (
            <div key={k} className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
              <div className="font-mono font-bold text-black">{k}</div>
              <div className="text-zinc-600 mt-0.5">{v}</div>
            </div>
          ))}
        </div>
      </div>

      {/* SDK Connector Examples */}
      <div className="bg-[#111111] text-white rounded-2xl border border-zinc-800 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {(['nodejs', 'python', 'curl'] as const).map((lang) => (
              <button
                key={lang}
                onClick={() => setActiveSdk(lang)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold uppercase ${
                  activeSdk === lang ? 'bg-[#F4C41C] text-black' : 'bg-zinc-800 text-zinc-300'
                }`}
              >
                {lang}
              </button>
            ))}
          </div>
          <button
            onClick={copyCode}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 text-xs font-bold text-[#F4C41C]"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Snippet'}</span>
          </button>
        </div>
        <pre className="text-[11px] font-mono overflow-x-auto text-emerald-300 p-3 bg-black/50 rounded-xl">
          {bundle?.sdkExamples?.[activeSdk] || 'Loading examples...'}
        </pre>
      </div>

      {/* Error Codes */}
      <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-zinc-200 font-black text-sm text-black">Standard Error Codes</div>
        <table className="w-full text-left text-xs">
          <thead className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-mono uppercase text-zinc-500">
            <tr>
              <th className="px-4 py-2.5">HTTP Status</th>
              <th className="px-4 py-2.5">Error Code(s)</th>
              <th className="px-4 py-2.5">Description</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {(bundle?.errorCodes || []).map((err: any) => (
              <tr key={err.status}>
                <td className="px-4 py-2.5 font-mono font-bold">{err.status}</td>
                <td className="px-4 py-2.5 font-mono text-[11px] text-rose-700">{err.code}</td>
                <td className="px-4 py-2.5 text-zinc-700">{err.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
