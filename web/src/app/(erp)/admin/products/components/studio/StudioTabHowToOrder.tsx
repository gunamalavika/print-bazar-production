'use client';

import React, { useRef, useState } from 'react';
import {
  api,
  HowToOrderCtaIcon,
  ProductHowToOrderConfig,
  resolveImageUrl,
} from '@/lib/api';
import {
  Play,
  Upload,
  Loader2,
  Trash2,
  Youtube,
  Instagram,
  Phone,
  MessageCircle,
  ArrowRight,
  ShoppingCart,
  Video,
  Link as LinkIcon,
  FileText,
  Sparkles,
  BookOpen,
  ExternalLink,
} from 'lucide-react';

interface StudioTabHowToOrderProps {
  description: string;
  setDescription: (val: string) => void;
  designGuidelines: string;
  setDesignGuidelines: (val: string) => void;
  designGuidelinesPdfUrl: string;
  setDesignGuidelinesPdfUrl: (val: string) => void;
  designGuidelinesPdfName: string;
  setDesignGuidelinesPdfName: (val: string) => void;
  config: ProductHowToOrderConfig;
  setConfig: React.Dispatch<React.SetStateAction<ProductHowToOrderConfig>>;
  onChange: () => void;
}

function detectPlatform(url: string): 'YOUTUBE' | 'INSTAGRAM' | null {
  const lower = (url || '').trim().toLowerCase();
  if (lower.includes('youtube.com/') || lower.includes('youtu.be/')) return 'YOUTUBE';
  if (lower.includes('instagram.com/') || lower.includes('instagr.am/')) return 'INSTAGRAM';
  return null;
}

function extractYouTubeId(url: string): string | null {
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

const CTA_ICON_OPTIONS: Array<{ value: HowToOrderCtaIcon; label: string }> = [
  { value: 'NONE', label: 'No Icon' },
  { value: 'WHATSAPP', label: 'WhatsApp' },
  { value: 'PHONE', label: 'Phone Call' },
  { value: 'CHAT', label: 'Chat Bubble' },
  { value: 'ARROW', label: 'Arrow Right' },
  { value: 'CART', label: 'Shopping Cart' },
];

export function StudioTabHowToOrder({
  description,
  setDescription,
  designGuidelines,
  setDesignGuidelines,
  designGuidelinesPdfUrl,
  setDesignGuidelinesPdfUrl,
  designGuidelinesPdfName,
  setDesignGuidelinesPdfName,
  config,
  setConfig,
  onChange,
}: StudioTabHowToOrderProps) {
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [thumbError, setThumbError] = useState<string | null>(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  const update = (patch: Partial<ProductHowToOrderConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
    onChange();
  };

  const handleVideoUrlChange = (val: string) => {
    const detected = detectPlatform(val);
    const patch: Partial<ProductHowToOrderConfig> = { videoUrl: val };
    if (detected) {
      patch.videoPlatform = detected;
      if (detected === 'YOUTUBE' && !config.thumbnailUrl) {
        const ytId = extractYouTubeId(val);
        if (ytId) {
          patch.thumbnailUrl = `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
          patch.useAutoThumbnail = true;
        }
      }
    }
    update(patch);
  };

  const handleAutoRetrieveThumb = () => {
    setThumbError(null);
    if ((config.videoPlatform || 'YOUTUBE') === 'YOUTUBE') {
      const ytId = extractYouTubeId(config.videoUrl || '');
      if (ytId) {
        update({
          thumbnailUrl: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
          useAutoThumbnail: true,
        });
      } else {
        setThumbError('Enter a valid YouTube URL first to auto-retrieve its thumbnail.');
      }
    } else {
      setThumbError('Instagram does not provide unauthenticated public thumbnails. Please upload a custom thumbnail image.');
    }
  };

  const handleUploadThumb = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setThumbError(null);
    if (!file.type.startsWith('image/')) {
      setThumbError('Please select a valid image file (PNG, JPG, WEBP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setThumbError('Thumbnail must be smaller than 5 MB.');
      return;
    }
    try {
      setUploadingThumb(true);
      const res = await api.uploadMedia(file);
      if (res?.url) {
        update({ thumbnailUrl: res.url, useAutoThumbnail: false });
      }
    } catch (err: any) {
      setThumbError(err?.message || 'Failed to upload thumbnail.');
    } finally {
      setUploadingThumb(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleUploadPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfError(null);
    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setPdfError('Please select a valid PDF (.pdf) file.');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setPdfError('Design Guidelines PDF must be smaller than 25 MB.');
      return;
    }
    try {
      setUploadingPdf(true);
      const res = await api.uploadMedia(file);
      if (res?.url) {
        setDesignGuidelinesPdfUrl(res.url);
        setDesignGuidelinesPdfName(res.originalName || file.name);
        onChange();
      }
    } catch (err: any) {
      setPdfError(err?.message || 'Failed to upload Design Guidelines PDF.');
    } finally {
      setUploadingPdf(false);
      if (pdfInputRef.current) pdfInputRef.current.value = '';
    }
  };

  const renderCtaPreviewIcon = () => {
    switch (config.ctaIcon) {
      case 'WHATSAPP':
      case 'CHAT':
        return <MessageCircle className="w-4 h-4" />;
      case 'PHONE':
        return <Phone className="w-4 h-4" />;
      case 'ARROW':
        return <ArrowRight className="w-4 h-4" />;
      case 'CART':
        return <ShoppingCart className="w-4 h-4" />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* SECTION 1 – PRODUCT DESCRIPTION */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-black" />
            1. Product Description
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Displayed in the Overview tab on the customer product details page.
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Product Description
          </label>
          <textarea
            rows={4}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              onChange();
            }}
            placeholder="Detailed commercial print specifications, finishes, and paper quality..."
            className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-black shadow-2xs leading-relaxed"
          />
        </div>
      </div>

      {/* SECTION 2 – DESIGN GUIDELINES */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-black" />
              2. Design Guidelines
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Bleed, resolution, safe area, and color mode instructions shown in the Design Guidelines tab.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const defaultTemplate = `1. Size: 3.7 x 2.2 in including bleed; final size 3.5 x 2 in.\n2. Safe Area: Keep key elements 5 mm inside the trim.\n3. Resolution: Use 300-500 DPI.\n4. Color: Design in CMYK.\n5. Fonts: Use 6-8 pt and convert text to outlines/curves.\n6. Review: Check all text, logos, QR codes, details, and alignment. Artwork will be printed exactly as submitted.`;
              setDesignGuidelines(defaultTemplate);
              onChange();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F4C41C]/25 border border-[#F4C41C] text-xs font-bold text-black hover:bg-[#F4C41C]/45 transition-colors self-start sm:self-auto cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Fill Standard Guidelines</span>
          </button>
        </div>

        <div>
          <textarea
            rows={5}
            value={designGuidelines}
            onChange={(e) => {
              setDesignGuidelines(e.target.value);
              onChange();
            }}
            placeholder={`1. Size: 3.7 x 2.2 in including bleed; final size 3.5 x 2 in.\n2. Safe Area: Keep key elements 5 mm inside the trim.\n3. Resolution: Use 300-500 DPI.\n4. Color: Design in CMYK.\n5. Fonts: Use 6-8 pt and convert text to outlines/curves.\n6. Review: Check all text, logos, QR codes, details, and alignment. Artwork will be printed exactly as submitted.`}
            className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-mono text-slate-900 focus:outline-none focus:border-black shadow-2xs leading-relaxed"
          />
          <p className="text-[11px] text-slate-400 mt-1">
            Leave blank to use the standard default design guidelines on the storefront.
          </p>
        </div>

        {/* Design Guidelines PDF (Optional Product-Specific Download) */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold text-slate-800 block">
                Design Guidelines PDF
              </span>
              <span className="text-[11px] text-slate-500">
                Optional downloadable PDF shown on the customer Design Guidelines tab.
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => pdfInputRef.current?.click()}
                disabled={uploadingPdf}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                {uploadingPdf ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                {designGuidelinesPdfUrl ? 'Replace PDF' : 'Upload PDF'}
              </button>

              {designGuidelinesPdfUrl && (
                <>
                  <a
                    href={resolveImageUrl(designGuidelinesPdfUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:border-black"
                  >
                    <span>Preview</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setDesignGuidelinesPdfUrl('');
                      setDesignGuidelinesPdfName('');
                      setPdfError(null);
                      onChange();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 text-red-600 text-xs font-semibold hover:bg-red-100 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    Remove
                  </button>
                </>
              )}

              <input
                ref={pdfInputRef}
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleUploadPdf}
                className="hidden"
              />
            </div>
          </div>

          {designGuidelinesPdfName && designGuidelinesPdfUrl && (
            <div className="text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg px-3 py-2 flex items-center gap-2 min-w-0">
              <FileText className="w-4 h-4 text-black shrink-0" />
              <span className="truncate">{designGuidelinesPdfName}</span>
            </div>
          )}

          <div>
            <input
              type="text"
              value={designGuidelinesPdfUrl}
              onChange={(e) => {
                setPdfError(null);
                setDesignGuidelinesPdfUrl(e.target.value);
                if (!e.target.value.trim()) {
                  setDesignGuidelinesPdfName('');
                }
                onChange();
              }}
              placeholder="Upload a PDF above or paste an external PDF URL (https://...)"
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-black"
            />
          </div>

          {pdfError && <p className="text-[11px] text-red-600">{pdfError}</p>}
        </div>
      </div>

      {/* SECTION 3 – HOW TO ORDER */}
      {/* Enable Toggle Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
            <Video className="w-5 h-5 text-black" />
            How to Order
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Configure an instructional video, heading, description, and CTA button specifically for this product&apos;s details page.
          </p>
        </div>

        <label className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={Boolean(config.enabled)}
            onChange={(e) => update({ enabled: e.target.checked })}
            className="rounded border-slate-300 text-black focus:ring-black"
          />
          <span className="text-xs sm:text-sm font-bold text-slate-900">
            Enable How to Order Tab
          </span>
        </label>
      </div>

      {/* Main Configuration Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Form Inputs */}
        <div className="lg:col-span-7 space-y-5">
          {/* Video Setup */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2.5">
              1. Instructional Video (Optional)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Video Platform
                </label>
                <select
                  value={config.videoPlatform || 'YOUTUBE'}
                  onChange={(e) =>
                    update({ videoPlatform: e.target.value as 'YOUTUBE' | 'INSTAGRAM' })
                  }
                  className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white"
                >
                  <option value="YOUTUBE">YouTube (Video / Shorts)</option>
                  <option value="INSTAGRAM">Instagram (Reels)</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Video URL
                </label>
                <input
                  type="url"
                  value={config.videoUrl || ''}
                  onChange={(e) => handleVideoUrlChange(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... or Shorts / Instagram Reel"
                  className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl"
                />
              </div>
            </div>

            {/* Thumbnail Upload & Auto-Retrieve */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">Video Thumbnail</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAutoRetrieveThumb}
                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:border-black"
                  >
                    Auto-Retrieve
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingThumb}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
                  >
                    {uploadingThumb ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Upload className="w-3 h-3" />
                    )}
                    {config.thumbnailUrl ? 'Replace Upload' : 'Upload Thumbnail'}
                  </button>
                  {config.thumbnailUrl && (
                    <button
                      type="button"
                      onClick={() => update({ thumbnailUrl: null, useAutoThumbnail: false })}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 text-red-600 text-xs font-semibold hover:bg-red-100"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remove
                    </button>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadThumb}
                    className="hidden"
                  />
                </div>
              </div>

              <input
                type="text"
                value={config.thumbnailUrl || ''}
                onChange={(e) =>
                  update({ thumbnailUrl: e.target.value || null, useAutoThumbnail: false })
                }
                placeholder="Auto-retrieved for YouTube or paste/upload custom thumbnail..."
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
              />
              {thumbError && <p className="text-[11px] text-red-600">{thumbError}</p>}
            </div>
          </div>

          {/* Heading & Description */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2.5">
              2. Heading &amp; Description
            </h3>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Custom Heading
              </label>
              <input
                type="text"
                value={config.heading || ''}
                onChange={(e) => update({ heading: e.target.value })}
                placeholder="e.g. Custom UV Ink Transfer Stickers"
                className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Description
              </label>
              <textarea
                rows={5}
                value={config.description || ''}
                onChange={(e) => update({ description: e.target.value })}
                placeholder="Explain step-by-step how to order this product. Supports paragraphs, line breaks, and lines starting with '-' or '*' for bullet points."
                className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl leading-relaxed"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Tip: Start lines with <code>- </code> to render clean bullet points.
              </p>
            </div>
          </div>

          {/* Call-to-Action Button */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="text-sm font-bold text-slate-900">
                3. Call-to-Action Button
              </h3>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(config.ctaEnabled)}
                  onChange={(e) => update({ ctaEnabled: e.target.checked })}
                  className="rounded border-slate-300 text-black focus:ring-black"
                />
                Enable CTA Button
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Button Text
                </label>
                <input
                  type="text"
                  value={config.ctaText || ''}
                  onChange={(e) =>
                    update({
                      ctaText: e.target.value,
                      ...(e.target.value.trim() && !config.ctaEnabled ? { ctaEnabled: true } : {}),
                    })
                  }
                  placeholder="e.g. Call / WhatsApp Support"
                  className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Destination URL
                </label>
                <div className="relative">
                  <LinkIcon className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={config.ctaUrl || ''}
                    onChange={(e) =>
                      update({
                        ctaUrl: e.target.value,
                        ...(e.target.value.trim() && !config.ctaEnabled ? { ctaEnabled: true } : {}),
                      })
                    }
                    placeholder="https://wa.me/... or tel:+91... or /contact"
                    className="w-full pl-8 pr-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Button Icon (Optional)
                </label>
                <select
                  value={config.ctaIcon || 'NONE'}
                  onChange={(e) => update({ ctaIcon: e.target.value as HowToOrderCtaIcon })}
                  className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white"
                >
                  {CTA_ICON_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Open Link In
                </label>
                <select
                  value={config.ctaTarget || '_self'}
                  onChange={(e) => update({ ctaTarget: e.target.value as '_self' | '_blank' })}
                  className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white"
                >
                  <option value="_self">Same Tab (_self)</option>
                  <option value="_blank">New Tab (_blank)</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Live Storefront Preview */}
        <div className="lg:col-span-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 sticky top-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Storefront Tab Preview
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  config.enabled
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {config.enabled ? 'Visible on Product Page' : 'Hidden'}
              </span>
            </div>

            <div className="space-y-4">
              {config.videoUrl && (
                <div className="aspect-video w-full rounded-xl bg-neutral-900 relative overflow-hidden flex items-center justify-center">
                  {config.thumbnailUrl ? (
                    <img
                      src={resolveImageUrl(config.thumbnailUrl)}
                      alt={config.heading || 'Instructional Video'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-white/70 text-xs flex flex-col items-center gap-1">
                      {config.videoPlatform === 'INSTAGRAM' ? (
                        <Instagram className="w-6 h-6" />
                      ) : (
                        <Youtube className="w-6 h-6" />
                      )}
                      <span>Video Thumbnail Preview</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                    <span className="w-11 h-11 rounded-full bg-white/95 text-black flex items-center justify-center shadow">
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    </span>
                  </div>
                </div>
              )}

              {config.heading && (
                <h4 className="text-lg font-bold text-neutral-950 leading-snug">
                  {config.heading}
                </h4>
              )}

              {config.description && (
                <p className="text-xs text-neutral-600 leading-relaxed whitespace-pre-line">
                  {config.description}
                </p>
              )}

              {config.ctaEnabled && config.ctaText && config.ctaUrl && (
                <div>
                  <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F4C41C] text-black font-bold text-xs shadow-2xs">
                    {renderCtaPreviewIcon()}
                    <span>{config.ctaText}</span>
                  </span>
                </div>
              )}

              {!config.videoUrl && !config.heading && !config.description && (
                <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                  Add a video, heading, or description to preview the How to Order tab.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
