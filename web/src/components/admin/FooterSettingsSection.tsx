'use client';

import React from 'react';
import {
  PanelBottom,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  SiteFooterColumn,
  SiteSettings,
} from '@/lib/site-settings';

interface FooterSettingsSectionProps {
  settings: SiteSettings;
  setSettings: React.Dispatch<React.SetStateAction<SiteSettings>>;
  onPersist: (nextSettings: SiteSettings) => Promise<void>;
  isSaving: boolean;
}

export function FooterSettingsSection({
  settings,
  setSettings,
  onPersist,
  isSaving,
}: FooterSettingsSectionProps) {
  const columns: SiteFooterColumn[] = Array.isArray(settings.footerColumns)
    ? settings.footerColumns
    : [];

  const updateColumns = (nextColumns: SiteFooterColumn[]) => {
    setSettings((prev) => ({ ...prev, footerColumns: nextColumns }));
  };

  const handleAddColumn = () => {
    updateColumns([
      ...columns,
      {
        id: `col-${Date.now()}`,
        title: 'New Section',
        links: [{ id: `link-${Date.now()}`, label: 'New Link', href: '/' }],
      },
    ]);
  };

  const handleDeleteColumn = (colId: string) => {
    updateColumns(columns.filter((c) => c.id !== colId));
  };

  const handleColumnTitleChange = (colId: string, title: string) => {
    updateColumns(columns.map((c) => (c.id === colId ? { ...c, title } : c)));
  };

  const handleAddLink = (colId: string) => {
    updateColumns(
      columns.map((c) =>
        c.id === colId
          ? {
              ...c,
              links: [
                ...c.links,
                {
                  id: `link-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                  label: 'New Link',
                  href: '/',
                },
              ],
            }
          : c
      )
    );
  };

  const handleUpdateLink = (
    colId: string,
    linkId: string,
    field: 'label' | 'href',
    value: string
  ) => {
    updateColumns(
      columns.map((c) =>
        c.id === colId
          ? {
              ...c,
              links: c.links.map((l) => (l.id === linkId ? { ...l, [field]: value } : l)),
            }
          : c
      )
    );
  };

  const handleMoveLink = (colId: string, idx: number, dir: -1 | 1) => {
    updateColumns(
      columns.map((c) => {
        if (c.id !== colId) return c;
        const target = idx + dir;
        if (target < 0 || target >= c.links.length) return c;
        const copy = [...c.links];
        const [moved] = copy.splice(idx, 1);
        copy.splice(target, 0, moved);
        return { ...c, links: copy };
      })
    );
  };

  const handleDeleteLink = (colId: string, linkId: string) => {
    updateColumns(
      columns.map((c) =>
        c.id === colId ? { ...c, links: c.links.filter((l) => l.id !== linkId) } : c
      )
    );
  };

  const showPayments = settings.showFooterPayments !== false;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-6 shadow-xs space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-slate-900 text-[#FFED00] shrink-0">
            <PanelBottom className="h-4 w-4" />
          </div>
          <h2 className="text-sm sm:text-base font-bold text-slate-900">
            Footer
          </h2>
        </div>

        <button
          type="button"
          onClick={() =>
            setSettings((prev) => ({
              ...prev,
              showFooterPayments: prev.showFooterPayments === false,
            }))
          }
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-bold transition cursor-pointer self-start sm:self-auto ${
            showPayments
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-slate-100 border-slate-200 text-slate-600'
          }`}
        >
          {showPayments ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          <span>Payment Badges {showPayments ? 'On' : 'Off'}</span>
        </button>
      </div>

      {/* Footer Description, Trust & Copyright */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-[11px] font-bold uppercase text-slate-600 block mb-1.5">
            Footer Tagline / Description
          </label>
          <input
            type="text"
            value={settings.footerTagline ?? ''}
            onChange={(e) => setSettings((prev) => ({ ...prev, footerTagline: e.target.value }))}
            placeholder="Custom Printing Services"
            className="w-full h-10 px-3 text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label className="text-[11px] font-bold uppercase text-slate-600 block mb-1.5">
            Copyright Text
          </label>
          <input
            type="text"
            value={settings.footerCopyright ?? ''}
            onChange={(e) => setSettings((prev) => ({ ...prev, footerCopyright: e.target.value }))}
            placeholder="© 2026 Print Bazzar. All rights reserved."
            className="w-full h-10 px-3 text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label className="text-[11px] font-bold uppercase text-slate-600 block mb-1.5">
            Trust Section Heading
          </label>
          <input
            type="text"
            value={settings.footerTrustTitle ?? ''}
            onChange={(e) => setSettings((prev) => ({ ...prev, footerTrustTitle: e.target.value }))}
            placeholder="Trust & Security Focused"
            className="w-full h-10 px-3 text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label className="text-[11px] font-bold uppercase text-slate-600 block mb-1.5">
            Trust Section Description
          </label>
          <input
            type="text"
            value={settings.footerTrustDescription ?? ''}
            onChange={(e) =>
              setSettings((prev) => ({ ...prev, footerTrustDescription: e.target.value }))
            }
            placeholder="Your security is encrypted in every transaction..."
            className="w-full h-10 px-3 text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-slate-900"
          />
        </div>
      </div>

      {/* Footer Link Columns */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase text-slate-600">
            Footer Link Columns ({columns.length})
          </span>
          <button
            type="button"
            onClick={handleAddColumn}
            className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Column</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {columns.map((col) => (
            <div
              key={col.id}
              className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3"
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={col.title}
                  onChange={(e) => handleColumnTitleChange(col.id, e.target.value)}
                  placeholder="Column Title"
                  className="flex-1 h-9 px-3 text-xs font-bold text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                />
                <button
                  type="button"
                  onClick={() => handleAddLink(col.id)}
                  className="h-9 px-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-800 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Link</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteColumn(col.id)}
                  title="Delete column"
                  className="h-9 w-9 rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 inline-flex items-center justify-center cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-2">
                {col.links.map((link, idx) => (
                  <div key={link.id} className="flex flex-col sm:flex-row gap-1.5 items-stretch sm:items-center">
                    <input
                      type="text"
                      value={link.label}
                      onChange={(e) => handleUpdateLink(col.id, link.id, 'label', e.target.value)}
                      placeholder="Label"
                      className="flex-1 h-8 px-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                    />
                    <input
                      type="text"
                      value={link.href}
                      onChange={(e) => handleUpdateLink(col.id, link.id, 'href', e.target.value)}
                      placeholder="/path or https://..."
                      className="flex-1 h-8 px-2.5 text-xs font-mono text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                    />
                    <div className="flex items-center gap-1 self-end sm:self-auto">
                      <button
                        type="button"
                        onClick={() => handleMoveLink(col.id, idx, -1)}
                        disabled={idx === 0}
                        className="p-1.5 rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveLink(col.id, idx, 1)}
                        disabled={idx === col.links.length - 1}
                        className="p-1.5 rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteLink(col.id, link.id)}
                        className="p-1.5 rounded border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Save Footer */}
      <div className="flex items-center justify-end pt-4 border-t border-slate-200">
        <button
          type="button"
          onClick={() => onPersist(settings)}
          disabled={isSaving}
          className="inline-flex items-center gap-2 bg-[#FFED00] hover:bg-[#F2DE00] text-black font-bold text-xs px-4 py-2 rounded-lg border border-black/20 shadow-xs transition active:scale-95 cursor-pointer disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          <span>{isSaving ? 'PUBLISHING...' : 'SAVE & PUBLISH'}</span>
        </button>
      </div>
    </div>
  );
}
