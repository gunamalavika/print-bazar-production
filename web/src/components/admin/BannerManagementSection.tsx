'use client';

import React, { useState, useEffect } from 'react';
import {
  Upload,
  Trash2,
  Save,
  Monitor,
  Smartphone,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import {
  api,
  ProductCategoryItem,
  CategoryBannerDto,
  resolveImageUrl,
} from '@/lib/api';

interface BannerEditorState {
  desktopImageUrl: string;
  mobileImageUrl: string;
  isEnabled: boolean;
}

const EMPTY_BANNER_STATE: BannerEditorState = {
  desktopImageUrl: '',
  mobileImageUrl: '',
  isEnabled: true,
};

function resolveAssetPreview(url?: string | null): string {
  if (!url || !url.trim()) return '';
  if (url.startsWith('/images/') || url.startsWith('data:')) return url;
  return resolveImageUrl(url);
}

export function BannerManagementSection() {
  const [categories, setCategories] = useState<ProductCategoryItem[]>([]);
  const [categoryBanners, setCategoryBanners] = useState<CategoryBannerDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Category Banner Editor State
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [catState, setCatState] = useState<BannerEditorState>(EMPTY_BANNER_STATE);
  const [catPreviewMode, setCatPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [isUploadingCatDesktop, setIsUploadingCatDesktop] = useState(false);
  const [isUploadingCatMobile, setIsUploadingCatMobile] = useState(false);
  const [isSavingCat, setIsSavingCat] = useState(false);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    let isMounted = true;
    async function loadAll() {
      setIsLoading(true);
      try {
        const [catsRes, catBannersRes] = await Promise.all([
          api.getCategories().catch(() => []),
          api.adminListCategoryBanners().catch(() => []),
        ]);
        if (!isMounted) return;
        const catList = Array.isArray(catsRes)
          ? catsRes
              .filter((c: ProductCategoryItem) => c.isActive !== false)
              .sort((a: ProductCategoryItem, b: ProductCategoryItem) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
          : [];
        setCategories(catList);
        setCategoryBanners(Array.isArray(catBannersRes) ? catBannersRes : []);

        if (catList.length > 0) {
          setSelectedCategoryId((prev) => prev || catList[0].id);
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    loadAll();
    return () => {
      isMounted = false;
    };
  }, []);

  // Sync Category Editor when selectedCategoryId or categoryBanners changes
  useEffect(() => {
    if (!selectedCategoryId) {
      setCatState(EMPTY_BANNER_STATE);
      return;
    }
    const existing = categoryBanners.find((b) => b.categoryId === selectedCategoryId);
    if (existing) {
      setCatState({
        desktopImageUrl: existing.desktopImageUrl || '',
        mobileImageUrl: existing.mobileImageUrl || '',
        isEnabled: existing.isEnabled,
      });
    } else {
      setCatState(EMPTY_BANNER_STATE);
    }
  }, [selectedCategoryId, categoryBanners]);

  const uploadBannerFile = async (
    file: File,
    setBusy: (b: boolean) => void,
    onDone: (url: string) => void
  ) => {
    setBusy(true);
    try {
      const res = await api.uploadMedia(file, 'branding');
      onDone(res.url);
    } catch (err: any) {
      alert(err?.message || 'Failed to upload banner image');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCategoryBanner = async () => {
    if (!selectedCategoryId) return;
    setIsSavingCat(true);
    try {
      const saved = await api.adminUpsertCategoryBanner(selectedCategoryId, {
        desktopImageUrl: catState.desktopImageUrl || null,
        mobileImageUrl: catState.mobileImageUrl || null,
        isEnabled: catState.isEnabled,
      });
      setCategoryBanners((prev) => {
        const others = prev.filter((b) => b.categoryId !== selectedCategoryId);
        return [...others, saved];
      });
      notify('Category banner saved successfully!');
    } catch (err: any) {
      alert(err?.message || 'Failed to save category banner');
    } finally {
      setIsSavingCat(false);
    }
  };

  const handleRemoveCategoryBanner = async (categoryId: string) => {
    if (!categoryId) return;
    try {
      await api.adminDeleteCategoryBanner(categoryId);
      setCategoryBanners((prev) => prev.filter((b) => b.categoryId !== categoryId));
      if (categoryId === selectedCategoryId) {
        setCatState(EMPTY_BANNER_STATE);
      }
      notify('Category banner removed');
    } catch (err: any) {
      alert(err?.message || 'Failed to remove category banner');
    }
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white text-xs font-bold px-4 py-3 rounded-xl shadow-xl border border-slate-700 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#F4C41C]" />
          <span>{toast}</span>
        </div>
      )}

      {/* ======================================================== */}
      {/* CATEGORY BANNERS SECTION                                 */}
      {/* ======================================================== */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-4">
          <div>
            <span className="inline-block px-2 py-0.5 rounded bg-[#F4C41C] text-black font-mono text-[10px] font-bold uppercase tracking-wider mb-1">
              CATEGORY PAGES
            </span>
            <h2 className="text-lg font-black text-slate-900 tracking-tight">
              Category Banners
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Upload standalone desktop and mobile banners for dedicated category pages (displayed with zero text overlay).
            </p>
          </div>
          {isLoading && (
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Loading...
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Controls */}
          <div className="lg:col-span-5 space-y-4">
            {/* Select Category */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 block">
                Select Category
              </label>
              <select
                value={selectedCategoryId}
                onChange={(e) => setSelectedCategoryId(e.target.value)}
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-900 focus:outline-none focus:border-black"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name} (/{cat.slug})
                  </option>
                ))}
              </select>
            </div>

            {/* Enable / Disable Toggle */}
            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div>
                <span className="text-xs font-bold text-slate-900 block">
                  Banner Status
                </span>
                <span className="text-[11px] text-slate-500">
                  {catState.isEnabled ? 'Visible on category page' : 'Hidden on storefront'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCatState((s) => ({ ...s, isEnabled: !s.isEnabled }))}
                className={`w-11 h-6 rounded-full transition-colors relative flex items-center px-0.5 cursor-pointer ${
                  catState.isEnabled ? 'bg-emerald-500' : 'bg-slate-300'
                }`}
                aria-label="Toggle category banner enabled"
              >
                <span
                  className={`w-5 h-5 rounded-full bg-white shadow transform transition-transform ${
                    catState.isEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Desktop Banner Upload */}
            <div className="p-3.5 rounded-xl border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <Monitor className="w-3.5 h-3.5 text-slate-600" />
                  Desktop Banner
                </span>
                {catState.desktopImageUrl && (
                  <button
                    type="button"
                    onClick={() => setCatState((s) => ({ ...s, desktopImageUrl: '' }))}
                    className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              <label className="flex items-center justify-center gap-2 w-full h-9 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 border border-slate-200 cursor-pointer transition-colors">
                {isUploadingCatDesktop ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : catState.desktopImageUrl ? (
                  <RefreshCw className="w-3.5 h-3.5" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>
                  {isUploadingCatDesktop
                    ? 'Uploading...'
                    : catState.desktopImageUrl
                    ? 'Replace Desktop Banner'
                    : 'Upload Desktop Banner'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      uploadBannerFile(f, setIsUploadingCatDesktop, (url) =>
                        setCatState((s) => ({ ...s, desktopImageUrl: url }))
                      );
                    }
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            {/* Mobile Banner Upload */}
            <div className="p-3.5 rounded-xl border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-slate-600" />
                  Mobile Banner (Optional)
                </span>
                {catState.mobileImageUrl && (
                  <button
                    type="button"
                    onClick={() => setCatState((s) => ({ ...s, mobileImageUrl: '' }))}
                    className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              <label className="flex items-center justify-center gap-2 w-full h-9 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 border border-slate-200 cursor-pointer transition-colors">
                {isUploadingCatMobile ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : catState.mobileImageUrl ? (
                  <RefreshCw className="w-3.5 h-3.5" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>
                  {isUploadingCatMobile
                    ? 'Uploading...'
                    : catState.mobileImageUrl
                    ? 'Replace Mobile Banner'
                    : 'Upload Mobile Banner'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      uploadBannerFile(f, setIsUploadingCatMobile, (url) =>
                        setCatState((s) => ({ ...s, mobileImageUrl: url }))
                      );
                    }
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleSaveCategoryBanner}
                disabled={!selectedCategoryId || isSavingCat}
                className="flex-1 h-10 bg-[#F4C41C] hover:bg-[#E0B212] text-black font-bold text-xs rounded-lg border border-black/20 shadow-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSavingCat ? 'Saving...' : 'Save Changes'}</span>
              </button>
              {categoryBanners.some((b) => b.categoryId === selectedCategoryId) && (
                <button
                  type="button"
                  onClick={() => handleRemoveCategoryBanner(selectedCategoryId)}
                  className="h-10 px-3 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-xs rounded-lg border border-rose-200 flex items-center gap-1 cursor-pointer"
                  title="Delete saved category banner"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              )}
            </div>
          </div>

          {/* Preview */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">Banner Preview</span>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                <button
                  type="button"
                  onClick={() => setCatPreviewMode('desktop')}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-md flex items-center gap-1 cursor-pointer ${
                    catPreviewMode === 'desktop' ? 'bg-white text-black shadow-2xs' : 'text-slate-500'
                  }`}
                >
                  <Monitor className="w-3 h-3" />
                  Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setCatPreviewMode('mobile')}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-md flex items-center gap-1 cursor-pointer ${
                    catPreviewMode === 'mobile' ? 'bg-white text-black shadow-2xs' : 'text-slate-500'
                  }`}
                >
                  <Smartphone className="w-3 h-3" />
                  Mobile
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex items-center justify-center min-h-[220px]">
              {(() => {
                const url =
                  catPreviewMode === 'mobile'
                    ? catState.mobileImageUrl || catState.desktopImageUrl
                    : catState.desktopImageUrl;
                const resolved = resolveAssetPreview(url);
                if (!resolved) {
                  return (
                    <div className="text-center text-slate-400 space-y-1.5">
                      <ImageIcon className="w-8 h-8 mx-auto opacity-50" />
                      <p className="text-xs font-medium">No {catPreviewMode} banner uploaded for this category</p>
                    </div>
                  );
                }
                return (
                  <div
                    className={`overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs ${
                      catPreviewMode === 'mobile' ? 'max-w-[320px] w-full' : 'w-full'
                    }`}
                  >
                    <img
                      src={resolved}
                      alt="Category banner preview"
                      className="w-full h-auto max-h-[240px] object-cover block"
                    />
                  </div>
                );
              })()}
            </div>

            {/* Configured Category Banners List */}
            {categoryBanners.length > 0 && (
              <div className="pt-2 space-y-1.5">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                  Configured Category Banners ({categoryBanners.length})
                </span>
                <div className="flex flex-wrap gap-2">
                  {categoryBanners.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedCategoryId(b.categoryId)}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                        selectedCategoryId === b.categoryId
                          ? 'bg-[#F4C41C]/30 border-black text-black'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          b.isEnabled ? 'bg-emerald-500' : 'bg-slate-300'
                        }`}
                      />
                      <span>{b.category?.name || b.categoryId}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
