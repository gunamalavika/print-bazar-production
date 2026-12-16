'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  AboutPageConfig,
  resolveAboutPageConfig,
} from '@/lib/about-page';
import { api, resolveImageUrl } from '@/lib/api';
import { Save, ExternalLink, Plus, Trash2, Upload } from 'lucide-react';

interface AboutPageSettingsTabProps {
  settings: any;
  onPersist: (nextSettings: any, message?: string) => Promise<void>;
}

export function AboutPageSettingsTab({ settings, onPersist }: AboutPageSettingsTabProps) {
  const [about, setAbout] = useState<AboutPageConfig>(() =>
    resolveAboutPageConfig(settings?.aboutPage),
  );
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  useEffect(() => {
    setAbout(resolveAboutPageConfig(settings?.aboutPage));
  }, [settings?.aboutPage]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onPersist(
        { ...settings, aboutPage: about },
        'About Page settings saved and published to /about!',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleUpload = async (
    file: File,
    onDone: (url: string) => void,
    key: string,
  ) => {
    setUploadingKey(key);
    try {
      const res = await api.uploadReferenceImage(file);
      if (res?.fileUrl) onDone(res.fileUrl);
    } catch (err: any) {
      alert(err?.message || 'Image upload failed');
    } finally {
      setUploadingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">About Us Page Configuration</h2>
          <p className="text-xs text-slate-500">
            Manage banners, company sections, highlights, team members, support, enquiry form, and SEO.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/about"
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Preview About Page</span>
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

      {/* A. General Settings */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">A. General Settings</h3>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={about.general.isVisible}
              onChange={(e) =>
                setAbout((p) => ({ ...p, general: { ...p.general, isVisible: e.target.checked } }))
              }
            />
            <span>Page Visible</span>
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Page Heading</label>
            <input
              type="text"
              value={about.general.pageHeading}
              onChange={(e) =>
                setAbout((p) => ({ ...p, general: { ...p.general, pageHeading: e.target.value } }))
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Breadcrumb Label</label>
            <input
              type="text"
              value={about.general.breadcrumbLabel}
              onChange={(e) =>
                setAbout((p) => ({
                  ...p,
                  general: { ...p.general, breadcrumbLabel: e.target.value },
                }))
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
          </div>
        </div>
      </div>

      {/* C. About Our Company & D. Creative Solutions */}
      {(
        [
          { key: 'companyIntro' as const, title: 'C. About Our Company' },
          { key: 'creativeSolutions' as const, title: 'D. Creative Solutions' },
        ] as const
      ).map(({ key, title }) => {
        const sec = about[key];
        return (
          <div key={key} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">{title}</h3>
              <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sec.isVisible}
                  onChange={(e) =>
                    setAbout((p) => ({ ...p, [key]: { ...p[key], isVisible: e.target.checked } }))
                  }
                />
                <span>Visible</span>
              </label>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Section Heading</label>
                <input
                  type="text"
                  value={sec.heading}
                  onChange={(e) =>
                    setAbout((p) => ({ ...p, [key]: { ...p[key], heading: e.target.value } }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div className="space-y-2">
                <label className="block font-semibold text-slate-700">Section Image</label>
                <div className="flex items-center gap-3">
                  {sec.imageUrl && (
                    <img
                      src={resolveImageUrl(sec.imageUrl)}
                      alt={sec.heading}
                      className="w-16 h-12 object-cover rounded border border-slate-200"
                    />
                  )}
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingKey === key ? 'Uploading...' : 'Upload Image'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          handleUpload(
                            f,
                            (url) =>
                              setAbout((p) => ({ ...p, [key]: { ...p[key], imageUrl: url } })),
                            key,
                          );
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="font-semibold text-slate-700">Content Points</label>
                <button
                  type="button"
                  onClick={() =>
                    setAbout((p) => ({
                      ...p,
                      [key]: { ...p[key], points: [...p[key].points, ''] },
                    }))
                  }
                  className="inline-flex items-center gap-1 text-black font-bold underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Point</span>
                </button>
              </div>
              {sec.points.map((pt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={pt}
                    onChange={(e) => {
                      const next = [...sec.points];
                      next[idx] = e.target.value;
                      setAbout((p) => ({ ...p, [key]: { ...p[key], points: next } }));
                    }}
                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = sec.points.filter((_, i) => i !== idx);
                      setAbout((p) => ({ ...p, [key]: { ...p[key], points: next } }));
                    }}
                    className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        );
      })}

      {/* F. Team Members */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">F. Team Members</h3>
          <button
            type="button"
            onClick={() =>
              setAbout((p) => ({
                ...p,
                teams: {
                  ...p.teams,
                  members: [
                    ...p.teams.members,
                    {
                      id: `tm-${Date.now()}`,
                      name: '',
                      designation: '',
                      imageUrl: '',
                      imageAlt: '',
                      isActive: true,
                    },
                  ],
                },
              }))
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Member</span>
          </button>
        </div>
        <div className="space-y-3">
          {about.teams.members.map((m, idx) => (
            <div key={m.id} className="p-3 rounded-lg border border-slate-200 bg-slate-50 grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
              <input
                type="text"
                placeholder="Full Name"
                value={m.name}
                onChange={(e) => {
                  const next = [...about.teams.members];
                  next[idx] = { ...m, name: e.target.value };
                  setAbout((p) => ({ ...p, teams: { ...p.teams, members: next } }));
                }}
                className="px-2.5 py-1.5 rounded border border-slate-300 bg-white"
              />
              <input
                type="text"
                placeholder="Designation"
                value={m.designation}
                onChange={(e) => {
                  const next = [...about.teams.members];
                  next[idx] = { ...m, designation: e.target.value };
                  setAbout((p) => ({ ...p, teams: { ...p.teams, members: next } }));
                }}
                className="px-2.5 py-1.5 rounded border border-slate-300 bg-white"
              />
              <div className="flex items-center gap-2">
                {m.imageUrl && (
                  <img
                    src={resolveImageUrl(m.imageUrl)}
                    alt={m.name}
                    className="w-9 h-9 rounded object-cover border border-slate-200"
                  />
                )}
                <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-300 bg-white font-semibold cursor-pointer">
                  <Upload className="w-3 h-3" />
                  <span>Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        handleUpload(
                          f,
                          (url) => {
                            const next = [...about.teams.members];
                            next[idx] = { ...m, imageUrl: url };
                            setAbout((p) => ({ ...p, teams: { ...p.teams, members: next } }));
                          },
                          m.id,
                        );
                      }
                    }}
                  />
                </label>
              </div>
              <div className="flex items-center justify-end gap-3">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={m.isActive}
                    onChange={(e) => {
                      const next = [...about.teams.members];
                      next[idx] = { ...m, isActive: e.target.checked };
                      setAbout((p) => ({ ...p, teams: { ...p.teams, members: next } }));
                    }}
                  />
                  <span>Active</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const next = about.teams.members.filter((_, i) => i !== idx);
                    setAbout((p) => ({ ...p, teams: { ...p.teams, members: next } }));
                  }}
                  className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* G. Support Section */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">G. Support Section</h3>
          <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={about.support.isVisible}
              onChange={(e) =>
                setAbout((p) => ({ ...p, support: { ...p.support, isVisible: e.target.checked } }))
              }
            />
            <span>Visible</span>
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Small Heading</label>
            <input
              type="text"
              value={about.support.smallHeading}
              onChange={(e) =>
                setAbout((p) => ({
                  ...p,
                  support: { ...p.support, smallHeading: e.target.value },
                }))
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Main Heading</label>
            <input
              type="text"
              value={about.support.mainHeading}
              onChange={(e) =>
                setAbout((p) => ({
                  ...p,
                  support: { ...p.support, mainHeading: e.target.value },
                }))
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="font-semibold text-slate-700">Description Paragraphs</label>
            <button
              type="button"
              onClick={() =>
                setAbout((p) => ({
                  ...p,
                  support: { ...p.support, paragraphs: [...p.support.paragraphs, ''] },
                }))
              }
              className="inline-flex items-center gap-1 text-black font-bold underline cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Paragraph</span>
            </button>
          </div>
          {about.support.paragraphs.map((para, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={para}
                onChange={(e) => {
                  const next = [...about.support.paragraphs];
                  next[idx] = e.target.value;
                  setAbout((p) => ({ ...p, support: { ...p.support, paragraphs: next } }));
                }}
                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300"
              />
              <button
                type="button"
                onClick={() => {
                  const next = about.support.paragraphs.filter((_, i) => i !== idx);
                  setAbout((p) => ({ ...p, support: { ...p.support, paragraphs: next } }));
                }}
                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="font-semibold text-slate-700">Support Statistics</label>
            <button
              type="button"
              onClick={() =>
                setAbout((p) => ({
                  ...p,
                  support: {
                    ...p.support,
                    stats: [...p.support.stats, { id: `st-${Date.now()}`, value: '', label: '' }],
                  },
                }))
              }
              className="inline-flex items-center gap-1 text-black font-bold underline cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Stat</span>
            </button>
          </div>
          {about.support.stats.map((st, idx) => (
            <div key={st.id} className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Value (e.g. 100%)"
                value={st.value}
                onChange={(e) => {
                  const next = [...about.support.stats];
                  next[idx] = { ...st, value: e.target.value };
                  setAbout((p) => ({ ...p, support: { ...p.support, stats: next } }));
                }}
                className="w-32 px-3 py-1.5 rounded-lg border border-slate-300"
              />
              <input
                type="text"
                placeholder="Label (e.g. Satisfaction)"
                value={st.label}
                onChange={(e) => {
                  const next = [...about.support.stats];
                  next[idx] = { ...st, label: e.target.value };
                  setAbout((p) => ({ ...p, support: { ...p.support, stats: next } }));
                }}
                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300"
              />
              <button
                type="button"
                onClick={() => {
                  const next = about.support.stats.filter((_, i) => i !== idx);
                  setAbout((p) => ({ ...p, support: { ...p.support, stats: next } }));
                }}
                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* H. Enquiry Form Settings */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">H. Enquiry Form Settings</h3>
          <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={about.enquiryForm.isVisible}
              onChange={(e) =>
                setAbout((p) => ({
                  ...p,
                  enquiryForm: { ...p.enquiryForm, isVisible: e.target.checked },
                }))
              }
            />
            <span>Visible</span>
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Form Heading</label>
            <input
              type="text"
              value={about.enquiryForm.heading}
              onChange={(e) =>
                setAbout((p) => ({
                  ...p,
                  enquiryForm: { ...p.enquiryForm, heading: e.target.value },
                }))
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Submit Button Text</label>
            <input
              type="text"
              value={about.enquiryForm.submitButtonText}
              onChange={(e) =>
                setAbout((p) => ({
                  ...p,
                  enquiryForm: { ...p.enquiryForm, submitButtonText: e.target.value },
                }))
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="font-semibold text-slate-700">Enquiry Categories</label>
            <button
              type="button"
              onClick={() =>
                setAbout((p) => ({
                  ...p,
                  enquiryForm: {
                    ...p.enquiryForm,
                    categories: [
                      ...p.enquiryForm.categories,
                      { id: `cat-${Date.now()}`, name: '', isActive: true },
                    ],
                  },
                }))
              }
              className="inline-flex items-center gap-1 text-black font-bold underline cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Category</span>
            </button>
          </div>
          {about.enquiryForm.categories.map((cat, idx) => (
            <div key={cat.id} className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Category name"
                value={cat.name}
                onChange={(e) => {
                  const next = [...about.enquiryForm.categories];
                  next[idx] = { ...cat, name: e.target.value };
                  setAbout((p) => ({ ...p, enquiryForm: { ...p.enquiryForm, categories: next } }));
                }}
                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300"
              />
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cat.isActive}
                  onChange={(e) => {
                    const next = [...about.enquiryForm.categories];
                    next[idx] = { ...cat, isActive: e.target.checked };
                    setAbout((p) => ({ ...p, enquiryForm: { ...p.enquiryForm, categories: next } }));
                  }}
                />
                <span>Active</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  const next = about.enquiryForm.categories.filter((_, i) => i !== idx);
                  setAbout((p) => ({ ...p, enquiryForm: { ...p.enquiryForm, categories: next } }));
                }}
                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* I. SEO Settings */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs">
        <h3 className="text-sm font-bold text-slate-900">I. SEO Settings</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Meta Title</label>
            <input
              type="text"
              value={about.seo.metaTitle}
              onChange={(e) =>
                setAbout((p) => ({ ...p, seo: { ...p.seo, metaTitle: e.target.value } }))
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Meta Description</label>
            <input
              type="text"
              value={about.seo.metaDescription}
              onChange={(e) =>
                setAbout((p) => ({ ...p, seo: { ...p.seo, metaDescription: e.target.value } }))
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
