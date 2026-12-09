'use client';

import React, { useRef, useState } from 'react';
import {
  Globe,
  Upload,
  Save,
  RotateCcw,
  Loader2,
  Eye,
  EyeOff,
} from 'lucide-react';
import { api } from '@/lib/api';
import {
  DEFAULT_SITE_SETTINGS,
  SiteSettings,
  resolveSiteAssetUrl,
} from '@/lib/site-settings';

interface BrandHeaderSettingsSectionProps {
  settings: SiteSettings;
  setSettings: React.Dispatch<React.SetStateAction<SiteSettings>>;
  onPersist: (nextSettings: SiteSettings) => Promise<void>;
  isSaving: boolean;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function BrandHeaderSettingsSection({
  settings,
  setSettings,
  onPersist,
  isSaving,
}: BrandHeaderSettingsSectionProps) {
  const headerLogoRef = useRef<HTMLInputElement | null>(null);
  const footerLogoRef = useRef<HTMLInputElement | null>(null);
  const [isUploading, setIsUploading] = useState<'header' | 'footer' | null>(null);

  const uploadLogo = async (target: 'header' | 'footer', file: File) => {
    setIsUploading(target);
    try {
      const res = await api.uploadMedia(file, 'branding');
      if (!res?.url) {
        throw new Error('Logo upload to S3 did not return a valid URL.');
      }
      setSettings((prev) => ({
        ...prev,
        ...(target === 'header' ? { siteLogoUrl: res.url } : { siteLogoDarkUrl: res.url }),
      }));
    } catch (err: any) {
      alert(err?.message || 'Failed to upload brand logo to S3.');
    } finally {
      setIsUploading(null);
    }
  };

  const toggleItems: Array<{
    key:
      | 'showHeaderSearch'
      | 'showHeaderWishlist'
      | 'showHeaderCart'
      | 'showHeaderCategories'
      | 'showHeaderSupport';
    label: string;
  }> = [
    { key: 'showHeaderSearch', label: 'Search Button' },
    { key: 'showHeaderWishlist', label: 'Wishlist Icon' },
    { key: 'showHeaderCart', label: 'Cart Icon' },
    { key: 'showHeaderCategories', label: 'Category Nav Bar' },
    { key: 'showHeaderSupport', label: 'Customer Support' },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-6 shadow-xs space-y-6">
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-slate-900 text-[#F4C41C] shrink-0">
            <Globe className="h-4 w-4" />
          </div>
          <h2 className="text-sm sm:text-base font-bold text-slate-900">
            Brand &amp; Header
          </h2>
        </div>
      </div>

      {/* Site Name & Catalogue Link Text */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-[11px] font-bold uppercase text-slate-600 block mb-1.5">
            Site / Brand Name
          </label>
          <input
            type="text"
            value={settings.siteName ?? ''}
            onChange={(e) => setSettings((prev) => ({ ...prev, siteName: e.target.value }))}
            placeholder="Print Bazzar"
            className="w-full h-10 px-3 text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label className="text-[11px] font-bold uppercase text-slate-600 block mb-1.5">
            Header Catalogue Label
          </label>
          <input
            type="text"
            value={settings.headerCatalogueText ?? ''}
            onChange={(e) =>
              setSettings((prev) => ({ ...prev, headerCatalogueText: e.target.value }))
            }
            placeholder="Full Catalogue"
            className="w-full h-10 px-3 text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label className="text-[11px] font-bold uppercase text-slate-600 block mb-1.5">
            Header Support Phone
          </label>
          <input
            type="text"
            value={settings.headerSupportPhone ?? ''}
            onChange={(e) =>
              setSettings((prev) => ({ ...prev, headerSupportPhone: e.target.value }))
            }
            placeholder="+91 98765 43210"
            className="w-full h-10 px-3 text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label className="text-[11px] font-bold uppercase text-slate-600 block mb-1.5">
            Header Support Label
          </label>
          <input
            type="text"
            value={settings.headerSupportLabel ?? ''}
            onChange={(e) =>
              setSettings((prev) => ({ ...prev, headerSupportLabel: e.target.value }))
            }
            placeholder="Customer Support"
            className="w-full h-10 px-3 text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-slate-900"
          />
        </div>
      </div>

      {/* Logo Uploaders */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Header Logo */}
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900">Header Logo (Light Background)</span>
            <button
              type="button"
              onClick={() =>
                setSettings((prev) => ({
                  ...prev,
                  siteLogoUrl: DEFAULT_SITE_SETTINGS.siteLogoUrl,
                }))
              }
              className="text-[11px] font-semibold text-slate-500 hover:text-slate-900 inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Default</span>
            </button>
          </div>

          <div className="h-20 rounded-xl bg-white border border-slate-200 flex items-center justify-center p-3 overflow-hidden">
            <img
              src={resolveSiteAssetUrl(settings.siteLogoUrl || '/brand-logo.png')}
              alt={settings.siteName || 'Site Logo'}
              className="max-h-full max-w-full object-contain"
            />
          </div>

          <input
            ref={headerLogoRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) uploadLogo('header', file);
              e.target.value = '';
            }}
          />

          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              disabled={isUploading === 'header'}
              onClick={() => headerLogoRef.current?.click()}
              className="h-9 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50 shrink-0"
            >
              {isUploading === 'header' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              <span>Upload Logo</span>
            </button>
            <input
              type="text"
              value={settings.siteLogoUrl ?? ''}
              onChange={(e) => setSettings((prev) => ({ ...prev, siteLogoUrl: e.target.value }))}
              placeholder="/brand-logo.png or https://..."
              className="flex-1 h-9 px-2.5 text-xs font-mono text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>
        </div>

        {/* Footer / Dark Logo */}
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900">Footer Logo (Dark Background)</span>
            <button
              type="button"
              onClick={() =>
                setSettings((prev) => ({
                  ...prev,
                  siteLogoDarkUrl: DEFAULT_SITE_SETTINGS.siteLogoDarkUrl,
                }))
              }
              className="text-[11px] font-semibold text-slate-500 hover:text-slate-900 inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Default</span>
            </button>
          </div>

          <div className="h-20 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center p-3 overflow-hidden">
            <img
              src={resolveSiteAssetUrl(
                settings.siteLogoDarkUrl || settings.siteLogoUrl || '/brand-logo-white.png'
              )}
              alt={settings.siteName || 'Footer Logo'}
              className="max-h-full max-w-full object-contain"
            />
          </div>

          <input
            ref={footerLogoRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) uploadLogo('footer', file);
              e.target.value = '';
            }}
          />

          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              disabled={isUploading === 'footer'}
              onClick={() => footerLogoRef.current?.click()}
              className="h-9 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50 shrink-0"
            >
              {isUploading === 'footer' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              <span>Upload Logo</span>
            </button>
            <input
              type="text"
              value={settings.siteLogoDarkUrl ?? ''}
              onChange={(e) =>
                setSettings((prev) => ({ ...prev, siteLogoDarkUrl: e.target.value }))
              }
              placeholder="/brand-logo-white.png or https://..."
              className="flex-1 h-9 px-2.5 text-xs font-mono text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>
        </div>
      </div>

      {/* Header Elements Visibility */}
      <div className="space-y-2.5">
        <span className="text-[11px] font-bold uppercase text-slate-600 block">
          Header Options
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {toggleItems.map((item) => {
            const enabled = settings[item.key] !== false;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() =>
                  setSettings((prev) => ({
                    ...prev,
                    [item.key]: prev[item.key] === false,
                  }))
                }
                className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 transition cursor-pointer ${
                  enabled
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-slate-50 border-slate-200 text-slate-500'
                }`}
              >
                <span className="truncate">{item.label}</span>
                {enabled ? (
                  <Eye className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <EyeOff className="w-4 h-4 text-slate-400 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Save Footer */}
      <div className="flex items-center justify-end pt-4 border-t border-slate-200">
        <button
          type="button"
          onClick={() => onPersist(settings)}
          disabled={isSaving || isUploading !== null}
          className="inline-flex items-center gap-2 bg-[#FFED00] hover:bg-[#F2DE00] text-black font-bold text-xs px-4 py-2 rounded-lg border border-black/20 shadow-xs transition active:scale-95 cursor-pointer disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          <span>{isSaving ? 'PUBLISHING...' : 'SAVE & PUBLISH'}</span>
        </button>
      </div>
    </div>
  );
}
