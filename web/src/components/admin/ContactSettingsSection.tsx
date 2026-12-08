'use client';

import React from 'react';
import {
  Phone,
  Mail,
  MapPin,
  Clock,
  MessageCircle,
  Share2,
  Save,
} from 'lucide-react';
import { SiteSettings, SiteSocialLinks } from '@/lib/site-settings';

interface ContactSettingsSectionProps {
  settings: SiteSettings;
  setSettings: React.Dispatch<React.SetStateAction<SiteSettings>>;
  onPersist: (nextSettings: SiteSettings) => Promise<void>;
  isSaving: boolean;
}

export function ContactSettingsSection({
  settings,
  setSettings,
  onPersist,
  isSaving,
}: ContactSettingsSectionProps) {
  const social = settings.socialLinks || {};

  const updateSocial = (key: keyof SiteSocialLinks, value: string) => {
    setSettings((prev) => ({
      ...prev,
      socialLinks: {
        ...(prev.socialLinks || {}),
        [key]: value,
      },
    }));
  };

  const socialFields: Array<{ key: keyof SiteSocialLinks; label: string; placeholder: string }> = [
    { key: 'facebook', label: 'Facebook URL', placeholder: 'https://facebook.com/yourpage' },
    { key: 'instagram', label: 'Instagram URL', placeholder: 'https://instagram.com/yourhandle' },
    { key: 'youtube', label: 'YouTube URL', placeholder: 'https://youtube.com/@yourchannel' },
    { key: 'linkedin', label: 'LinkedIn URL', placeholder: 'https://linkedin.com/company/yourcompany' },
    { key: 'twitter', label: 'X (Twitter) URL', placeholder: 'https://x.com/yourhandle' },
    { key: 'pinterest', label: 'Pinterest URL', placeholder: 'https://pinterest.com/yourprofile' },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-6 shadow-xs space-y-6">
      <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
        <div className="p-2 rounded-xl bg-slate-900 text-[#F4C41C] shrink-0">
          <Phone className="h-4 w-4" />
        </div>
        <h2 className="text-sm sm:text-base font-bold text-slate-900">
          Contact &amp; Social
        </h2>
      </div>

      {/* Contact Details */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-[11px] font-bold uppercase text-slate-600 flex items-center gap-1.5 mb-1.5">
            <Phone className="w-3.5 h-3.5 text-slate-400" />
            <span>Phone Number</span>
          </label>
          <input
            type="text"
            value={settings.contactPhone ?? ''}
            onChange={(e) => setSettings((prev) => ({ ...prev, contactPhone: e.target.value }))}
            placeholder="+91 98765 43210"
            className="w-full h-10 px-3 text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label className="text-[11px] font-bold uppercase text-slate-600 flex items-center gap-1.5 mb-1.5">
            <Mail className="w-3.5 h-3.5 text-slate-400" />
            <span>Support Email</span>
          </label>
          <input
            type="email"
            value={settings.contactEmail ?? ''}
            onChange={(e) => setSettings((prev) => ({ ...prev, contactEmail: e.target.value }))}
            placeholder="support@printbazaar.com"
            className="w-full h-10 px-3 text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label className="text-[11px] font-bold uppercase text-slate-600 flex items-center gap-1.5 mb-1.5">
            <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
            <span>WhatsApp Number (with country code)</span>
          </label>
          <input
            type="text"
            value={settings.contactWhatsapp ?? ''}
            onChange={(e) => setSettings((prev) => ({ ...prev, contactWhatsapp: e.target.value }))}
            placeholder="+919876543210"
            className="w-full h-10 px-3 text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label className="text-[11px] font-bold uppercase text-slate-600 flex items-center gap-1.5 mb-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>Business Hours</span>
          </label>
          <input
            type="text"
            value={settings.contactHours ?? ''}
            onChange={(e) => setSettings((prev) => ({ ...prev, contactHours: e.target.value }))}
            placeholder="Mon–Sat, 9:00 AM – 7:00 PM"
            className="w-full h-10 px-3 text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-slate-900"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="text-[11px] font-bold uppercase text-slate-600 flex items-center gap-1.5 mb-1.5">
            <MapPin className="w-3.5 h-3.5 text-slate-400" />
            <span>Address</span>
          </label>
          <textarea
            rows={2}
            value={settings.contactAddress ?? ''}
            onChange={(e) => setSettings((prev) => ({ ...prev, contactAddress: e.target.value }))}
            placeholder="Street address, city, state, PIN code"
            className="w-full p-3 text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-slate-900"
          />
        </div>
      </div>

      {/* Social Media Links */}
      <div className="space-y-3 pt-2 border-t border-slate-200">
        <div className="flex items-center gap-2">
          <Share2 className="w-4 h-4 text-slate-600" />
          <span className="text-xs font-bold uppercase text-slate-700">
            Social Media Links
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {socialFields.map((field) => (
            <div key={field.key}>
              <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">
                {field.label}
              </label>
              <input
                type="url"
                value={social[field.key] ?? ''}
                onChange={(e) => updateSocial(field.key, e.target.value)}
                placeholder={field.placeholder}
                className="w-full h-9 px-3 text-xs font-mono text-slate-800 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-slate-900"
              />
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
