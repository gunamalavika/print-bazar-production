'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import {
  PolicyKey,
  PolicyDocumentConfig,
  DEFAULT_POLICY_PAGES,
  resolvePolicyDocument,
  sanitizePolicyHtml,
} from '@/lib/policy-pages';

export function PolicyDocumentView({ policyKey }: { policyKey: PolicyKey }) {
  const [doc, setDoc] = useState<PolicyDocumentConfig>(DEFAULT_POLICY_PAGES[policyKey]);

  useEffect(() => {
    api
      .getSiteSettings()
      .then((res: any) => {
        if (res?.policyPages) {
          setDoc(resolvePolicyDocument(res.policyPages, policyKey));
        }
      })
      .catch(() => {});
  }, [policyKey]);

  return (
    <div className="min-h-screen bg-white text-neutral-900 font-sans py-10 sm:py-14">
      <div className="store-container">
        <header className="mb-8 pb-4 border-b border-neutral-200">
          <h1 className="text-[26px] sm:text-[28px] font-bold text-black tracking-tight">
            {doc.title}
          </h1>
          {doc.lastUpdated && (
            <p className="text-xs sm:text-sm text-neutral-500 mt-1.5">
              Last Updated: {doc.lastUpdated}
            </p>
          )}
        </header>

        <article
          className="text-[15px] sm:text-base text-neutral-700 leading-[1.7] space-y-5 [&_h2]:text-[18px] [&_h2]:sm:text-[20px] [&_h2]:font-semibold [&_h2]:text-black [&_h2]:mt-6 [&_h2]:mb-2 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-black [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-black [&_a]:underline [&_a]:break-all"
          dangerouslySetInnerHTML={{ __html: sanitizePolicyHtml(doc.contentHtml) }}
        />
      </div>
    </div>
  );
}
