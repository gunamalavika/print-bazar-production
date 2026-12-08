'use client';

import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  api,
  AdminWatchAndBuyVideo,
  ProductCategoryItem,
  WatchAndBuyPlatform,
  WatchAndBuyProductSummary,
  resolveImageUrl,
} from '@/lib/api';
import { SiteSettings } from '@/lib/site-settings';
import {
  Plus,
  Trash2,
  Edit3,
  GripVertical,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Play,
  Upload,
  X,
  Search,
  Package,
  Video,
  Youtube,
  Instagram,
  ChevronUp,
  ChevronDown,
  RefreshCw,
} from 'lucide-react';

interface WatchAndBuySettingsSectionProps {
  settings: SiteSettings;
  setSettings: React.Dispatch<React.SetStateAction<SiteSettings>>;
  onPersist: (next: SiteSettings) => Promise<void>;
  isSaving: boolean;
}

function detectPlatformFromUrl(url: string): WatchAndBuyPlatform | null {
  const lower = (url || '').trim().toLowerCase();
  if (
    lower.includes('youtube.com/') ||
    lower.includes('youtu.be/')
  ) {
    return 'YOUTUBE';
  }
  if (lower.includes('instagram.com/') || lower.includes('instagr.am/')) {
    return 'INSTAGRAM';
  }
  return null;
}

function extractYouTubeIdClient(url: string): string | null {
  try {
    const u = new URL(url.trim());
    const host = u.hostname.replace(/^www\./i, '').toLowerCase();
    const parts = u.pathname.split('/').filter(Boolean);
    let id = '';
    if (host === 'youtu.be') id = parts[0] || '';
    else if (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') id = parts[1] || '';
    else id = u.searchParams.get('v') || '';
    id = id.replace(/[^a-zA-Z0-9_-]/g, '');
    return id.length >= 6 ? id : null;
  } catch {
    return null;
  }
}

export function WatchAndBuySettingsSection({
  settings,
  setSettings,
  onPersist,
  isSaving,
}: WatchAndBuySettingsSectionProps) {
  const [videos, setVideos] = useState<AdminWatchAndBuyVideo[]>([]);
  const [categories, setCategories] = useState<ProductCategoryItem[]>([]);
  const [products, setProducts] = useState<WatchAndBuyProductSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  // Form modal / panel state
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [platform, setPlatform] = useState<WatchAndBuyPlatform>('YOUTUBE');
  const [videoUrl, setVideoUrl] = useState('');
  const [title, setTitle] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState<string>('');
  const [selectedProduct, setSelectedProduct] = useState<WatchAndBuyProductSummary | null>(null);
  const [displayOrder, setDisplayOrder] = useState<number>(0);
  const [isActive, setIsActive] = useState<boolean>(true);

  // Product picker search/filter state
  const [productDropdownOpen, setProductDropdownOpen] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('');
  const [loadingProducts, setLoadingProducts] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const loadWatchAndBuy = async () => {
    try {
      setLoading(true);
      const [wbRes, catRes, prodRes] = await Promise.all([
        api.adminGetWatchAndBuy(),
        api.getCategories(),
        api.adminSearchWatchAndBuyProducts(),
      ]);
      setVideos(wbRes.videos || []);
      setCategories(Array.isArray(catRes) ? catRes : []);
      setProducts(Array.isArray(prodRes) ? prodRes : []);
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to load Watch & Buy configuration');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWatchAndBuy();
  }, []);

  // Refresh product search from backend when filter/search changes
  useEffect(() => {
    if (!formOpen) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        setLoadingProducts(true);
        const list = await api.adminSearchWatchAndBuyProducts(
          productSearch.trim() || undefined,
          productCategoryFilter || undefined,
        );
        if (active) setProducts(Array.isArray(list) ? list : []);
      } catch {
        // Keep current list on transient error
      } finally {
        if (active) setLoadingProducts(false);
      }
    }, 220);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [productSearch, productCategoryFilter, formOpen]);

  const sectionEnabled = settings.watchAndBuyEnabled !== false;
  const sectionHeading = settings.watchAndBuyHeading ?? 'WATCH & BUY';

  const handleSaveSectionSettings = async () => {
    const next: SiteSettings = {
      ...settings,
      watchAndBuyEnabled: sectionEnabled,
      watchAndBuyHeading: (sectionHeading || 'WATCH & BUY').trim() || 'WATCH & BUY',
    };
    setSettings(next);
    await onPersist(next);
    window.dispatchEvent(new CustomEvent('pb_watch_and_buy_updated'));
    showToast('success', 'Watch & Buy section settings saved.');
  };

  const openAddForm = () => {
    setEditingId(null);
    setPlatform('YOUTUBE');
    setVideoUrl('');
    setTitle('');
    setThumbnailUrl('');
    setSelectedProduct(null);
    setDisplayOrder(videos.length);
    setIsActive(true);
    setProductSearch('');
    setProductCategoryFilter('');
    setProductDropdownOpen(false);
    setFormOpen(true);
  };

  const openEditForm = (v: AdminWatchAndBuyVideo) => {
    setEditingId(v.id);
    setPlatform(v.platform);
    setVideoUrl(v.videoUrl);
    setTitle(v.title || '');
    setThumbnailUrl(v.thumbnailUrl || '');
    setSelectedProduct(v.product || null);
    setDisplayOrder(v.displayOrder ?? 0);
    setIsActive(v.isActive !== false);
    setProductSearch('');
    setProductCategoryFilter('');
    setProductDropdownOpen(false);
    setFormOpen(true);
  };

  const handleUrlChange = (val: string) => {
    setVideoUrl(val);
    const detected = detectPlatformFromUrl(val);
    if (detected) {
      setPlatform(detected);
      if (detected === 'YOUTUBE' && !thumbnailUrl) {
        const ytId = extractYouTubeIdClient(val);
        if (ytId) {
          setThumbnailUrl(`https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`);
        }
      }
    }
  };

  const handleAutoRetrieveThumbnail = () => {
    if (platform === 'YOUTUBE') {
      const ytId = extractYouTubeIdClient(videoUrl);
      if (ytId) {
        setThumbnailUrl(`https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`);
        showToast('success', 'YouTube thumbnail retrieved automatically.');
      } else {
        showToast('error', 'Enter a valid YouTube URL first to retrieve its thumbnail.');
      }
    } else {
      showToast('error', 'Instagram does not allow direct unauthenticated thumbnail fetching. Please upload a custom thumbnail image.');
    }
  };

  const handleThumbnailUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('error', 'Please select a valid image file (PNG, JPG, WEBP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('error', 'Thumbnail image must be smaller than 5 MB.');
      return;
    }
    try {
      setUploadingThumb(true);
      const res = await api.uploadMedia(file, 'branding');
      if (res?.url) {
        setThumbnailUrl(res.url);
        showToast('success', 'Thumbnail uploaded successfully.');
      }
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to upload thumbnail image.');
    } finally {
      setUploadingThumb(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmitVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoUrl.trim()) {
      showToast('error', 'Video URL is required.');
      return;
    }
    try {
      setSubmitting(true);
      const payload = {
        platform,
        videoUrl: videoUrl.trim(),
        title: title.trim() || null,
        thumbnailUrl: thumbnailUrl.trim() || null,
        productId: selectedProduct?.id || null,
        displayOrder: Number(displayOrder) || 0,
        isActive,
      };
      if (editingId) {
        await api.adminUpdateWatchAndBuyVideo(editingId, payload);
        showToast('success', 'Video card updated.');
      } else {
        await api.adminCreateWatchAndBuyVideo(payload);
        showToast('success', 'Video card added to Watch & Buy.');
      }
      setFormOpen(false);
      await loadWatchAndBuy();
      window.dispatchEvent(new CustomEvent('pb_watch_and_buy_updated'));
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to save video entry.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (v: AdminWatchAndBuyVideo) => {
    try {
      await api.adminUpdateWatchAndBuyVideo(v.id, {
        platform: v.platform,
        videoUrl: v.videoUrl,
        isActive: !v.isActive,
      });
      await loadWatchAndBuy();
      window.dispatchEvent(new CustomEvent('pb_watch_and_buy_updated'));
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to update video status.');
    }
  };

  const handleDeleteVideo = async (v: AdminWatchAndBuyVideo) => {
    if (!confirm(`Delete "${v.title || v.product?.name || v.videoUrl}" from Watch & Buy?`)) {
      return;
    }
    try {
      await api.adminDeleteWatchAndBuyVideo(v.id);
      showToast('success', 'Video deleted.');
      await loadWatchAndBuy();
      window.dispatchEvent(new CustomEvent('pb_watch_and_buy_updated'));
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to delete video.');
    }
  };

  const persistReorder = async (nextList: AdminWatchAndBuyVideo[]) => {
    setVideos(nextList);
    try {
      await api.adminReorderWatchAndBuyVideos(nextList.map((v) => v.id));
      window.dispatchEvent(new CustomEvent('pb_watch_and_buy_updated'));
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to save video order.');
      await loadWatchAndBuy();
    }
  };

  const handleDropReorder = (targetIndex: number) => {
    if (draggedIndex === null || draggedIndex === targetIndex) {
      setDraggedIndex(null);
      return;
    }
    const copy = [...videos];
    const [moved] = copy.splice(draggedIndex, 1);
    copy.splice(targetIndex, 0, moved);
    setDraggedIndex(null);
    persistReorder(copy.map((v, idx) => ({ ...v, displayOrder: idx })));
  };

  const moveVideo = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= videos.length) return;
    const copy = [...videos];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    persistReorder(copy.map((v, i) => ({ ...v, displayOrder: i })));
  };

  const activeCategories = useMemo(
    () => categories.filter((c) => c.isActive !== false),
    [categories],
  );

  return (
    <div className="space-y-6">
      {/* Section-Level Configuration */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-100 pb-4">
          <div>
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <Video className="w-5 h-5 text-black" />
              Watch &amp; Buy Video Showcase
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">
              Manage vertical 9:16 YouTube &amp; Instagram product showcase videos displayed below the Our Clients section on the homepage.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={loadWatchAndBuy}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={openAddForm}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-black text-white text-xs font-bold uppercase tracking-wider hover:bg-gray-800 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Video
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-5">
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Section Heading
            </label>
            <input
              type="text"
              value={sectionHeading}
              onChange={(e) =>
                setSettings((prev) => ({ ...prev, watchAndBuyHeading: e.target.value }))
              }
              placeholder="WATCH & BUY"
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-black"
            />
          </div>

          <div className="md:col-span-4 flex items-center h-10">
            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={sectionEnabled}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    watchAndBuyEnabled: e.target.checked,
                  }))
                }
                className="w-4 h-4 rounded border-gray-300 text-black focus:ring-black"
              />
              <span className="text-sm font-semibold text-gray-800">
                Enable Watch &amp; Buy on Homepage
              </span>
            </label>
          </div>

          <div className="md:col-span-3 flex justify-end">
            <button
              type="button"
              onClick={handleSaveSectionSettings}
              disabled={isSaving}
              className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#FFED00] text-black font-bold text-xs uppercase tracking-wider hover:bg-[#e5d500] disabled:opacity-60 transition-colors shadow-xs"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save Section Settings
            </button>
          </div>
        </div>
      </div>

      {toast && (
        <div
          className={`flex items-center gap-2.5 px-4 py-3 rounded-xl text-sm font-medium border ${
            toast.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-red-50 text-red-800 border-red-200'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Add / Edit Video Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmitVideo}
          className="bg-white rounded-2xl border-2 border-black p-5 sm:p-6 space-y-5 shadow-md"
        >
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <h3 className="text-base font-bold text-gray-900">
              {editingId ? 'Edit Watch & Buy Video' : 'Add New Watch & Buy Video'}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="p-1.5 text-gray-400 hover:text-black rounded-lg hover:bg-gray-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Fields */}
            <div className="lg:col-span-8 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Video Platform
                  </label>
                  <select
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value as WatchAndBuyPlatform)}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-black"
                  >
                    <option value="YOUTUBE">YouTube (Video / Shorts)</option>
                    <option value="INSTAGRAM">Instagram (Reels / Video)</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Video URL *
                  </label>
                  <input
                    type="url"
                    required
                    value={videoUrl}
                    onChange={(e) => handleUrlChange(e.target.value)}
                    placeholder="https://www.youtube.com/shorts/... or https://www.instagram.com/reel/..."
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-black"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Custom Video Title (Optional)
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Foil Stickers Unboxing & Print Quality"
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-black"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Display Order
                  </label>
                  <input
                    type="number"
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-black"
                  />
                </div>
              </div>

              {/* Thumbnail Controls */}
              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-gray-800">
                    Video Thumbnail (9:16 Vertical Recommended)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAutoRetrieveThumbnail}
                      className="px-2.5 py-1 rounded-lg bg-white border border-gray-300 text-xs font-semibold text-gray-700 hover:border-black"
                    >
                      Auto-Retrieve
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingThumb}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black text-white text-xs font-semibold hover:bg-gray-800 disabled:opacity-50"
                    >
                      {uploadingThumb ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Upload className="w-3 h-3" />
                      )}
                      {thumbnailUrl ? 'Replace Upload' : 'Upload Thumbnail'}
                    </button>
                    {thumbnailUrl && (
                      <button
                        type="button"
                        onClick={() => setThumbnailUrl('')}
                        className="px-2.5 py-1 rounded-lg bg-red-50 text-red-600 text-xs font-semibold hover:bg-red-100"
                      >
                        Remove
                      </button>
                    )}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleThumbnailUpload}
                      className="hidden"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  value={thumbnailUrl}
                  onChange={(e) => setThumbnailUrl(e.target.value)}
                  placeholder="Auto-filled for YouTube or upload custom image..."
                  className="w-full px-3 py-1.5 text-xs bg-white border border-gray-300 rounded-lg"
                />
              </div>

              {/* Dynamic Product Selection */}
              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-3 relative">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-gray-800">
                      Link Existing Product (Optional)
                    </span>
                    <p className="text-[11px] text-gray-500">
                      Product name, image, and pricing sync automatically from the catalog.
                    </p>
                  </div>
                  {selectedProduct && (
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(null)}
                      className="text-xs font-semibold text-red-600 hover:underline"
                    >
                      Remove Product
                    </button>
                  )}
                </div>

                {selectedProduct ? (
                  <div className="flex items-center justify-between gap-3 bg-white border border-gray-300 rounded-xl p-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-gray-100 border border-gray-200 overflow-hidden shrink-0 flex items-center justify-center">
                        {selectedProduct.imageUrl ? (
                          <img
                            src={resolveImageUrl(selectedProduct.imageUrl)}
                            alt={selectedProduct.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Package className="w-4 h-4 text-gray-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-gray-900 truncate">
                          {selectedProduct.name}
                        </div>
                        <div className="text-[11px] text-gray-500 flex items-center gap-2">
                          <span>{selectedProduct.categoryName || 'Uncategorized'}</span>
                          <span>• ₹{Number(selectedProduct.sellingPrice || 0).toLocaleString('en-IN')}</span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setProductDropdownOpen((prev) => !prev)}
                      className="px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-semibold hover:bg-gray-50 shrink-0"
                    >
                      Change
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setProductDropdownOpen((prev) => !prev)}
                    className="w-full flex items-center justify-between px-3 py-2.5 bg-white border border-gray-300 rounded-xl text-xs font-medium text-gray-600 hover:border-black"
                  >
                    <span className="flex items-center gap-2">
                      <Search className="w-3.5 h-3.5 text-gray-400" />
                      Search &amp; select an existing Print Bazar product...
                    </span>
                    <ChevronDown className="w-4 h-4 text-gray-400" />
                  </button>
                )}

                {productDropdownOpen && (
                  <div className="bg-white border border-gray-300 rounded-xl shadow-lg p-3 space-y-2.5 z-20">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={productSearch}
                          onChange={(e) => setProductSearch(e.target.value)}
                          placeholder="Search by product name or SKU..."
                          className="w-full pl-8 pr-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-black"
                        />
                      </div>
                      <select
                        value={productCategoryFilter}
                        onChange={(e) => setProductCategoryFilter(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
                      >
                        <option value="">All Categories</option>
                        {activeCategories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="max-h-52 overflow-y-auto divide-y divide-gray-100">
                      {loadingProducts ? (
                        <div className="py-6 text-center text-xs text-gray-400">
                          Searching products...
                        </div>
                      ) : products.length === 0 ? (
                        <div className="py-6 text-center text-xs text-gray-400">
                          No matching products found.
                        </div>
                      ) : (
                        products.map((prod) => (
                          <button
                            key={prod.id}
                            type="button"
                            onClick={() => {
                              setSelectedProduct(prod);
                              setProductDropdownOpen(false);
                            }}
                            className="w-full flex items-center justify-between gap-2 p-2 hover:bg-[#FFED00]/15 rounded-lg text-left transition-colors"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-8 h-8 rounded bg-gray-100 border border-gray-200 overflow-hidden shrink-0 flex items-center justify-center">
                                {prod.imageUrl ? (
                                  <img
                                    src={resolveImageUrl(prod.imageUrl)}
                                    alt={prod.name}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <Package className="w-3.5 h-3.5 text-gray-400" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-gray-900 truncate">
                                  {prod.name}
                                </div>
                                <div className="text-[10px] text-gray-500">
                                  {prod.categoryName} • {prod.status}
                                </div>
                              </div>
                            </div>
                            <span className="text-xs font-bold text-gray-900 shrink-0">
                              ₹{Number(prod.sellingPrice || 0).toLocaleString('en-IN')}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="rounded border-gray-300 text-black focus:ring-black"
                  />
                  Active (Visible on Homepage)
                </label>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className="px-4 py-2 rounded-xl border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#FFED00] text-black text-xs font-bold uppercase tracking-wider hover:bg-[#e5d500] disabled:opacity-60"
                  >
                    {submitting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    {editingId ? 'Update Video' : 'Save Video'}
                  </button>
                </div>
              </div>
            </div>

            {/* Right: Live 9:16 Card Preview */}
            <div className="lg:col-span-4 flex flex-col items-center justify-start bg-gray-50 rounded-xl border border-gray-200 p-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-3">
                Card Preview
              </span>
              <div className="w-44 bg-white rounded-xl border border-gray-200 overflow-hidden shadow-xs">
                <div className="aspect-[9/16] bg-neutral-900 relative flex items-center justify-center overflow-hidden">
                  {thumbnailUrl ? (
                    <img
                      src={resolveImageUrl(thumbnailUrl)}
                      alt={title || 'Video Preview'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-center px-3 text-white/70 text-[11px]">
                      {platform === 'INSTAGRAM' ? (
                        <Instagram className="w-6 h-6 mx-auto mb-1 text-white" />
                      ) : (
                        <Youtube className="w-6 h-6 mx-auto mb-1 text-white" />
                      )}
                      No thumbnail yet
                    </div>
                  )}
                  <div className="absolute inset-0 flex items-center justify-center bg-black/15">
                    <div className="w-9 h-9 rounded-full bg-white/95 text-black flex items-center justify-center shadow">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </div>
                  </div>
                </div>
                {selectedProduct && (
                  <div className="p-2 flex items-center gap-2 border-t border-gray-100">
                    <div className="w-8 h-8 rounded bg-gray-100 overflow-hidden shrink-0">
                      {selectedProduct.imageUrl && (
                        <img
                          src={resolveImageUrl(selectedProduct.imageUrl)}
                          alt={selectedProduct.name}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-gray-900 truncate">
                        {selectedProduct.name}
                      </div>
                      <div className="text-[11px] font-bold text-black">
                        ₹{Number(selectedProduct.sellingPrice || 0).toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Existing Video Cards List */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <div>
            <h3 className="text-sm font-bold text-gray-900">
              Configured Watch &amp; Buy Videos ({videos.length})
            </h3>
            <p className="text-xs text-gray-500">
              Drag and drop cards or use the arrows to reorder how they appear in the homepage carousel.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="py-12 flex items-center justify-center text-sm text-gray-500">
            <Loader2 className="w-5 h-5 animate-spin mr-2" />
            Loading videos...
          </div>
        ) : videos.length === 0 ? (
          <div className="border border-dashed border-gray-300 rounded-2xl p-10 text-center space-y-2">
            <Video className="w-8 h-8 text-gray-400 mx-auto" />
            <div className="text-sm font-bold text-gray-800">No Watch &amp; Buy videos yet</div>
            <p className="text-xs text-gray-500 max-w-md mx-auto">
              Add YouTube videos, YouTube Shorts, or Instagram Reels and optionally link them to Print Bazar products.
            </p>
            <button
              type="button"
              onClick={openAddForm}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFED00] text-black text-xs font-bold uppercase"
            >
              <Plus className="w-3.5 h-3.5" />
              Add First Video
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {videos.map((v, idx) => (
              <div
                key={v.id}
                draggable
                onDragStart={() => setDraggedIndex(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDropReorder(idx)}
                className={`rounded-xl border bg-white overflow-hidden flex flex-col transition-all ${
                  v.isActive ? 'border-gray-200 shadow-2xs' : 'border-gray-200 opacity-60'
                }`}
              >
                {/* Top Controls */}
                <div className="px-3 py-2 bg-gray-50 border-b border-gray-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <GripVertical className="w-4 h-4 text-gray-400 cursor-grab shrink-0" />
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-gray-200 text-[10px] font-bold uppercase text-gray-700">
                      {v.platform === 'INSTAGRAM' ? (
                        <Instagram className="w-3 h-3" />
                      ) : (
                        <Youtube className="w-3 h-3" />
                      )}
                      {v.platform}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveVideo(idx, -1)}
                      className="p-1 text-gray-400 hover:text-black disabled:opacity-30"
                      title="Move Left / Up"
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === videos.length - 1}
                      onClick={() => moveVideo(idx, 1)}
                      className="p-1 text-gray-400 hover:text-black disabled:opacity-30"
                      title="Move Right / Down"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* 9:16 Preview */}
                <div className="aspect-[9/16] bg-neutral-900 relative overflow-hidden">
                  {v.thumbnailUrl ? (
                    <img
                      src={resolveImageUrl(v.thumbnailUrl)}
                      alt={v.title || v.product?.name || 'Video thumbnail'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-white/60 text-xs">
                      No Thumbnail
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/15 flex items-center justify-center">
                    <div className="w-10 h-10 rounded-full bg-white/95 text-black flex items-center justify-center shadow">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </div>
                  </div>
                </div>

                {/* Linked Product + Actions */}
                <div className="p-3 space-y-2.5 flex-1 flex flex-col justify-between">
                  <div>
                    {v.title && (
                      <div className="text-xs font-bold text-gray-900 truncate mb-1">
                        {v.title}
                      </div>
                    )}
                    {v.product ? (
                      <div className="flex items-center gap-2 bg-gray-50 rounded-lg p-1.5 border border-gray-100">
                        <div className="w-8 h-8 rounded bg-white border border-gray-200 overflow-hidden shrink-0">
                          {v.product.imageUrl && (
                            <img
                              src={resolveImageUrl(v.product.imageUrl)}
                              alt={v.product.name}
                              className="w-full h-full object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-semibold text-gray-900 truncate">
                            {v.product.name}
                          </div>
                          <div className="text-[11px] font-bold text-black">
                            ₹{Number(v.product.sellingPrice || 0).toLocaleString('en-IN')}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-[11px] text-gray-400 italic">No linked product</div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(v)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold ${
                        v.isActive
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {v.isActive ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      {v.isActive ? 'Active' : 'Inactive'}
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditForm(v)}
                        className="p-1.5 text-gray-600 hover:text-black hover:bg-gray-100 rounded-lg"
                        title="Edit Video"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteVideo(v)}
                        className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                        title="Delete Video"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
