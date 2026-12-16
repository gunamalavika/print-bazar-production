'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  PolicyKey,
  PolicyPagesMap,
  DEFAULT_POLICY_PAGES,
  resolvePolicyDocument,
  sanitizePolicyHtml,
} from '@/lib/policy-pages';
import { Save, ExternalLink, Bold, Italic, Underline, List, ListOrdered, Link2, Heading2 } from 'lucide-react';

interface PolicyPagesSettingsTabProps {
  settings: any;
  onPersist: (nextSettings: any, message?: string) => Promise<void>;
}

const POLICY_TABS: Array<{ key: PolicyKey; label: string; href: string }> = [
  { key: 'privacy', label: 'Privacy Policy', href: '/privacy-policy' },
  { key: 'terms', label: 'Terms & Conditions', href: '/terms' },
  { key: 'shipping', label: 'Shipping & Delivery Policy', href: '/shipping-policy' },
];

export function PolicyPagesSettingsTab({ settings, onPersist }: PolicyPagesSettingsTabProps) {
  const [subTab, setSubTab] = useState<PolicyKey>('privacy');
  const [policies, setPolicies] = useState<PolicyPagesMap>(() => ({
    privacy: resolvePolicyDocument(settings?.policyPages, 'privacy'),
    terms: resolvePolicyDocument(settings?.policyPages, 'terms'),
    shipping: resolvePolicyDocument(settings?.policyPages, 'shipping'),
  }));
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPolicies({
      privacy: resolvePolicyDocument(settings?.policyPages, 'privacy'),
      terms: resolvePolicyDocument(settings?.policyPages, 'terms'),
      shipping: resolvePolicyDocument(settings?.policyPages, 'shipping'),
    });
    setDirty(false);
  }, [settings?.policyPages]);

  const currentDoc = policies[subTab];
  const currentTabMeta = POLICY_TABS.find((t) => t.key === subTab)!;

  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== currentDoc.contentHtml) {
      editorRef.current.innerHTML = currentDoc.contentHtml;
    }
  }, [subTab, currentDoc.contentHtml]);

  const execFormat = (cmd: string, value?: string) => {
    document.execCommand(cmd, false, value);
    if (editorRef.current) {
      const html = editorRef.current.innerHTML;
      setPolicies((prev) => ({
        ...prev,
        [subTab]: { ...prev[subTab], contentHtml: html },
      }));
      setDirty(true);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const sanitized: PolicyPagesMap = {
        privacy: {
          ...policies.privacy,
          contentHtml: sanitizePolicyHtml(policies.privacy.contentHtml),
        },
        terms: {
          ...policies.terms,
          contentHtml: sanitizePolicyHtml(policies.terms.contentHtml),
        },
        shipping: {
          ...policies.shipping,
          contentHtml: sanitizePolicyHtml(policies.shipping.contentHtml),
        },
      };
      await onPersist(
        { ...settings, policyPages: sanitized },
        `${currentTabMeta.label} saved and published!`,
      );
      setDirty(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Policy Pages Management</h2>
          <p className="text-xs text-slate-500">
            Edit Privacy Policy, Terms &amp; Conditions, and Shipping &amp; Delivery Policy.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {dirty && (
            <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md">
              Unsaved changes
            </span>
          )}
          <Link
            href={currentTabMeta.href}
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Preview Page</span>
          </Link>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F4C41C] hover:bg-[#E0B212] disabled:opacity-50 text-black text-xs font-bold cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {POLICY_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setSubTab(t.key)}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer shrink-0 ${
              subTab === t.key
                ? 'bg-[#F4C41C] text-black'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Editor Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Page Title</label>
            <input
              type="text"
              value={currentDoc.title}
              onChange={(e) => {
                setPolicies((p) => ({
                  ...p,
                  [subTab]: { ...p[subTab], title: e.target.value },
                }));
                setDirty(true);
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-[#F4C41C]"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Last Updated</label>
            <input
              type="date"
              value={currentDoc.lastUpdated}
              onChange={(e) => {
                setPolicies((p) => ({
                  ...p,
                  [subTab]: { ...p[subTab], lastUpdated: e.target.value },
                }));
                setDirty(true);
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-[#F4C41C]"
            />
          </div>
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1.5">Page Content</label>
          {/* Rich-Text Toolbar */}
          <div className="flex flex-wrap items-center gap-1 p-2 border border-b-0 border-slate-300 rounded-t-lg bg-slate-50">
            <button
              type="button"
              onClick={() => execFormat('formatBlock', 'h2')}
              className="p-1.5 rounded hover:bg-slate-200 text-slate-700 cursor-pointer"
              title="Section Heading"
            >
              <Heading2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => execFormat('bold')}
              className="p-1.5 rounded hover:bg-slate-200 text-slate-700 cursor-pointer"
              title="Bold"
            >
              <Bold className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => execFormat('italic')}
              className="p-1.5 rounded hover:bg-slate-200 text-slate-700 cursor-pointer"
              title="Italic"
            >
              <Italic className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => execFormat('underline')}
              className="p-1.5 rounded hover:bg-slate-200 text-slate-700 cursor-pointer"
              title="Underline"
            >
              <Underline className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => execFormat('insertUnorderedList')}
              className="p-1.5 rounded hover:bg-slate-200 text-slate-700 cursor-pointer"
              title="Bullet List"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => execFormat('insertOrderedList')}
              className="p-1.5 rounded hover:bg-slate-200 text-slate-700 cursor-pointer"
              title="Numbered List"
            >
              <ListOrdered className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const url = window.prompt('Enter URL (https://...)');
                if (url) execFormat('createLink', url);
              }}
              className="p-1.5 rounded hover:bg-slate-200 text-slate-700 cursor-pointer"
              title="Insert Link"
            >
              <Link2 className="w-4 h-4" />
            </button>
          </div>

          <div
            ref={editorRef}
            contentEditable
            onInput={(e) => {
              const html = e.currentTarget.innerHTML;
              setPolicies((p) => ({
                ...p,
                [subTab]: { ...p[subTab], contentHtml: html },
              }));
              setDirty(true);
            }}
            className="min-h-[340px] p-4 border border-slate-300 rounded-b-lg bg-white text-sm text-neutral-800 leading-relaxed focus:outline-none focus:border-[#F4C41C] [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:mt-4 [&_h2]:mb-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:underline"
          />
        </div>
      </div>
    </div>
  );
}
