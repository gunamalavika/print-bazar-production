'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  RiInformationLine,
  RiFileTextLine,
  RiCheckLine,
  RiFileCopyLine,
  RiCheckDoubleLine,
  RiPrinterLine,
} from 'react-icons/ri';
import {
  ChevronLeft,
  ChevronRight,
  Play,
  ExternalLink,
  MessageCircle,
  Phone,
  ArrowRight,
  ShoppingCart,
  Youtube,
  Instagram,
  PlayCircle,
  Download,
} from 'lucide-react';
import { DynamicProduct, HowToOrderCtaIcon, api, resolveImageUrl } from '@/lib/api';
import { resolveProductCardPricing } from '@/lib/product-pricing';
import { ProductCard } from '@/components/ui/ProductCard';

interface ProductDetailsAndRelatedProps {
  product: DynamicProduct;
}

const DEFAULT_DESIGN_GUIDELINES = `1. Size: 3.7 x 2.2 in including bleed; final size 3.5 x 2 in.
2. Safe Area: Keep key elements 5 mm inside the trim.
3. Resolution: Use 300-500 DPI.
4. Color: Design in CMYK.
5. Fonts: Use 6-8 pt and convert text to outlines/curves.
6. Review: Check all text, logos, QR codes, details, and alignment. Artwork will be printed exactly as submitted.`;

const GUIDELINE_POINTS = [
  {
    step: '1',
    title: 'Size & Bleed',
    detail: '3.7 x 2.2 in including bleed; final size 3.5 x 2 in.',
    tip: 'Ensure background graphics extend to the full bleed edge to avoid white margins.',
  },
  {
    step: '2',
    title: 'Safe Area Margin',
    detail: 'Keep key elements 5 mm inside the trim line.',
    tip: 'Keep text, phone numbers, and QR codes safely inside this margin to prevent cutting.',
  },
  {
    step: '3',
    title: 'Print Resolution',
    detail: 'Use 300 - 500 DPI.',
    tip: 'Web images (72 DPI) will print blurry. Always use high-resolution raster or vector assets.',
  },
  {
    step: '4',
    title: 'Color Mode',
    detail: 'Design in CMYK color space.',
    tip: 'RGB colors convert automatically and may shift in hue. Submit in Fogra39 or US Web Coated CMYK.',
  },
  {
    step: '5',
    title: 'Typography & Fonts',
    detail: 'Use 6-8 pt minimum and convert all fonts to outlines / curves.',
    tip: 'Outlining prevents missing font replacement issues when jobs are ripped for press plates.',
  },
  {
    step: '6',
    title: 'Pre-Flight Artwork Review',
    detail: 'Check all text, logos, QR codes, details, and alignment.',
    tip: 'Artwork will be printed exactly as submitted. Double-check spelling and test QR codes with your camera.',
  },
];

export function ProductDetailsAndRelated({ product }: ProductDetailsAndRelatedProps) {
  const howToOrder = product.howToOrderConfig || null;
  const hasHtoVideo = Boolean(howToOrder?.videoUrl && howToOrder.videoUrl.trim());
  const hasHtoHeading = Boolean(howToOrder?.heading && howToOrder.heading.trim());
  const hasHtoDescription = Boolean(howToOrder?.description && howToOrder.description.trim());
  const hasHtoCta = Boolean(
    howToOrder?.ctaEnabled &&
      howToOrder?.ctaText &&
      howToOrder.ctaText.trim() &&
      howToOrder?.ctaUrl &&
      howToOrder.ctaUrl.trim(),
  );
  const showHowToOrderTab = Boolean(
    howToOrder?.enabled && (hasHtoVideo || hasHtoHeading || hasHtoDescription || hasHtoCta),
  );

  const [activeTab, setActiveTab] = useState<'how-to-order' | 'overview' | 'guidelines'>('overview');
  const [isHtoVideoPlaying, setIsHtoVideoPlaying] = useState(false);
  const [allProducts, setAllProducts] = useState<DynamicProduct[]>([]);
  const [isLoadingRelated, setIsLoadingRelated] = useState(true);

  // Scroll ref and state for Similar Products carousel
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  // Fetch all backend products dynamically
  useEffect(() => {
    let isMounted = true;
    async function loadCatalog() {
      try {
        const prods = await api.getProducts();
        if (isMounted && Array.isArray(prods)) {
          setAllProducts(prods);
        }
      } catch (err) {
        console.warn('Failed to load related products catalog:', err);
      } finally {
        if (isMounted) setIsLoadingRelated(false);
      }
    }
    loadCatalog();
    return () => {
      isMounted = false;
    };
  }, []);

  // Filter Similar Products: exclude current product, prioritize same category, then other published backend products
  const similarProducts = useMemo(() => {
    if (!allProducts.length) return [];
    const validProds = allProducts.filter(
      (p) => p.id !== product.id && p.isActive !== false && (!p.status || p.status === 'PUBLISHED')
    );
    if (!validProds.length) return [];

    const sameCat = validProds.filter((p) => p.categoryId === product.categoryId);
    const otherCat = validProds.filter((p) => p.categoryId !== product.categoryId);

    return [...sameCat, ...otherCat];
  }, [allProducts, product.id, product.categoryId]);

  // Check scroll capability
  const checkScroll = useCallback(() => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      setCanScrollLeft(scrollLeft > 10);
      setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
    }
  }, []);

  useEffect(() => {
    checkScroll();
    const el = scrollRef.current;
    if (el) {
      el.addEventListener('scroll', checkScroll, { passive: true });
      window.addEventListener('resize', checkScroll);
      return () => {
        el.removeEventListener('scroll', checkScroll);
        window.removeEventListener('resize', checkScroll);
      };
    }
  }, [checkScroll, similarProducts]);

  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const containerWidth = scrollRef.current.clientWidth;
      const scrollAmount = direction === 'left' ? -containerWidth * 0.75 : containerWidth * 0.75;
      scrollRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  // Guidelines PDF Download Handler
  const rawGuidelinesPdfUrl = product.designGuidelinesPdfUrl?.trim() || '';
  const resolvedGuidelinesPdfUrl = rawGuidelinesPdfUrl ? resolveImageUrl(rawGuidelinesPdfUrl) : '';
  const guidelinesPdfFilename =
    product.designGuidelinesPdfName?.trim() ||
    `${(product.slug || product.name || 'design-guidelines').replace(/[^a-zA-Z0-9_-]/g, '-')}.pdf`;

  const handleDownloadGuidelines = async () => {
    if (!resolvedGuidelinesPdfUrl) return;
    const isExternalCrossOrigin =
      rawGuidelinesPdfUrl.startsWith('http://') || rawGuidelinesPdfUrl.startsWith('https://');
    if (isExternalCrossOrigin && typeof window !== 'undefined') {
      try {
        const targetOrigin = new URL(resolvedGuidelinesPdfUrl).origin;
        if (targetOrigin !== window.location.origin && !rawGuidelinesPdfUrl.includes('/uploads/')) {
          window.open(resolvedGuidelinesPdfUrl, '_blank', 'noopener,noreferrer');
          return;
        }
      } catch {
        window.open(resolvedGuidelinesPdfUrl, '_blank', 'noopener,noreferrer');
        return;
      }
    }

    try {
      const response = await fetch(resolvedGuidelinesPdfUrl);
      if (!response.ok) throw new Error('Download failed');
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = guidelinesPdfFilename.toLowerCase().endsWith('.pdf')
        ? guidelinesPdfFilename
        : `${guidelinesPdfFilename}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
    } catch {
      window.open(resolvedGuidelinesPdfUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const renderCtaIcon = (icon?: HowToOrderCtaIcon) => {
    switch (icon) {
      case 'WHATSAPP':
      case 'CHAT':
        return <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'PHONE':
        return <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'ARROW':
        return <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'CART':
        return <ShoppingCart className="w-4 h-4 shrink-0" aria-hidden="true" />;
      default:
        return null;
    }
  };

  const renderSafeDescription = (raw: string) => {
    // Strip any raw HTML tags cleanly and split into paragraphs & bullet items
    const cleaned = raw.replace(/<[^>]*>/g, '').trim();
    const lines = cleaned.split(/\r?\n/);
    const blocks: Array<{ type: 'p'; text: string } | { type: 'ul'; items: string[] }> = [];

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (/^[-*•]\s+/.test(trimmed)) {
        const itemText = trimmed.replace(/^[-*•]\s+/, '');
        const last = blocks[blocks.length - 1];
        if (last && last.type === 'ul') {
          last.items.push(itemText);
        } else {
          blocks.push({ type: 'ul', items: [itemText] });
        }
      } else {
        blocks.push({ type: 'p', text: trimmed });
      }
    }

    return (
      <div className="space-y-2.5 text-xs sm:text-sm text-neutral-700 leading-relaxed font-sans">
        {blocks.map((block, bIdx) =>
          block.type === 'ul' ? (
            <ul key={bIdx} className="list-disc pl-5 space-y-1">
              {block.items.map((item, iIdx) => (
                <li key={iIdx}>{item}</li>
              ))}
            </ul>
          ) : (
            <p key={bIdx}>{block.text}</p>
          ),
        )}
      </div>
    );
  };

  return (
    <div className="w-full bg-white mt-8 sm:mt-10">
      {/* ======================================================== */}
      {/* 1. PRODUCT SPECIFICATION & GUIDELINES TABS              */}
      {/* ======================================================== */}
      <section className="store-container py-6 sm:py-8 border-t border-slate-200">
        {/* Tab Navigation Pill Bar */}
        <div
          role="tablist"
          aria-label="Product Information Tabs"
          className="flex items-center gap-1.5 sm:gap-2 border-b border-slate-200 pb-px overflow-x-auto no-scrollbar"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'overview'}
            onClick={() => setActiveTab('overview')}
            className={`flex items-center gap-1.5 sm:gap-2 py-2.5 sm:py-3 px-3 sm:px-4 min-h-[44px] text-xs sm:text-sm font-bold border-b transition-all whitespace-nowrap cursor-pointer rounded-t-[8px] ${
              activeTab === 'overview'
                ? 'border-black text-black bg-slate-50'
                : 'border-transparent text-slate-500 hover:text-slate-900 hover:bg-slate-50/50'
            }`}
          >
            <RiInformationLine className="w-4 h-4" />
            <span>Overview</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'guidelines'}
            onClick={() => setActiveTab('guidelines')}
            className={`flex items-center gap-1.5 sm:gap-2 py-2.5 sm:py-3 px-3 sm:px-4 min-h-[44px] text-xs sm:text-sm font-bold border-b transition-all whitespace-nowrap cursor-pointer rounded-t-[8px] ${
              activeTab === 'guidelines'
                ? 'border-black text-black bg-slate-50'
                : 'border-transparent text-slate-500 hover:text-slate-900 hover:bg-slate-50/50'
            }`}
          >
            <RiFileTextLine className="w-4 h-4" />
            <span>Design Guidelines</span>
          </button>

          {showHowToOrderTab && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'how-to-order'}
              onClick={() => setActiveTab('how-to-order')}
              className={`flex items-center gap-1.5 sm:gap-2 py-2.5 sm:py-3 px-3 sm:px-4 min-h-[44px] text-xs sm:text-sm font-bold border-b transition-all whitespace-nowrap cursor-pointer rounded-t-[8px] ${
                activeTab === 'how-to-order'
                  ? 'border-black text-black bg-slate-50'
                  : 'border-transparent text-slate-500 hover:text-slate-900 hover:bg-slate-50/50'
              }`}
            >
              <PlayCircle className="w-4 h-4" />
              <span>How to Order</span>
            </button>
          )}
        </div>

        {/* Tab Content Panels */}
        <div className="pt-5 sm:pt-6">
          {/* TAB 3 (Last): HOW TO ORDER (Product-Specific) */}
          {activeTab === 'how-to-order' && showHowToOrderTab && howToOrder && (
            <div
              role="tabpanel"
              aria-label="How to Order"
              className={
                hasHtoVideo
                  ? 'flex flex-col md:flex-row md:items-center gap-6 lg:gap-10'
                  : 'max-w-3xl'
              }
            >
              {/* Left Column — Left-Aligned Instructional Video */}
              {hasHtoVideo && (
                <div
                  className={`w-full shrink-0 ${
                    howToOrder.isVerticalVideo
                      ? 'md:w-[270px] lg:w-[290px]'
                      : 'md:w-[440px] lg:w-[500px]'
                  }`}
                >
                  <div
                    className={`relative w-full bg-neutral-950 rounded-xl overflow-hidden shadow-sm border border-neutral-200/80 ${
                      howToOrder.isVerticalVideo ? 'aspect-[9/16]' : 'aspect-video'
                    }`}
                  >
                    {isHtoVideoPlaying && howToOrder.embedUrl ? (
                      <iframe
                        src={howToOrder.embedUrl}
                        title={howToOrder.heading || `${product.name} - How to Order`}
                        className="w-full h-full border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                      />
                    ) : (
                      <>
                        {howToOrder.thumbnailUrl ? (
                          <img
                            src={resolveImageUrl(howToOrder.thumbnailUrl)}
                            alt={howToOrder.heading || `${product.name} instructional video`}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center bg-neutral-900 text-white/80 p-6 text-center">
                            {howToOrder.videoPlatform === 'INSTAGRAM' ? (
                              <Instagram className="w-10 h-10 mb-2 text-[#F4C41C]" />
                            ) : (
                              <Youtube className="w-10 h-10 mb-2 text-[#F4C41C]" />
                            )}
                            <span className="text-xs sm:text-sm font-medium">
                              {howToOrder.heading || 'Watch Instructional Video'}
                            </span>
                          </div>
                        )}

                        <div
                          className="absolute inset-0 bg-black/20 pointer-events-none"
                          aria-hidden="true"
                        />

                        {howToOrder.embedUrl ? (
                          <button
                            type="button"
                            onClick={() => setIsHtoVideoPlaying(true)}
                            aria-label={`Play instructional video: ${howToOrder.heading || product.name}`}
                            className="absolute inset-0 w-full h-full flex items-center justify-center cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F4C41C]"
                          >
                            <span className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-white/95 text-black flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:bg-[#F4C41C] transition-all duration-150">
                              <Play className="w-6 h-6 fill-current ml-0.5" />
                            </span>
                          </button>
                        ) : (
                          <a
                            href={howToOrder.videoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Watch on ${howToOrder.videoPlatform === 'INSTAGRAM' ? 'Instagram' : 'YouTube'}`}
                            className="absolute inset-0 w-full h-full flex items-center justify-center group"
                          >
                            <span className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-white/95 text-black flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:bg-[#F4C41C] transition-all duration-150">
                              <Play className="w-6 h-6 fill-current ml-0.5" />
                            </span>
                          </a>
                        )}
                      </>
                    )}
                  </div>

                  {/* External Playback Fallback Link */}
                  {howToOrder.videoUrl && (
                    <div className="mt-2 flex justify-end">
                      <a
                        href={howToOrder.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-500 hover:text-black transition-colors"
                      >
                        <span>
                          Watch on {howToOrder.videoPlatform === 'INSTAGRAM' ? 'Instagram' : 'YouTube'}
                        </span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>
              )}

              {/* Right Column — Heading, Description & CTA */}
              {(hasHtoHeading || hasHtoDescription || hasHtoCta) && (
                <div className="flex-1 min-w-0 space-y-4 text-left">
                  {hasHtoHeading && (
                    <h3 className="text-xl sm:text-2xl lg:text-[26px] font-bold text-neutral-950 tracking-tight leading-snug font-sans">
                      {howToOrder.heading}
                    </h3>
                  )}

                  {hasHtoDescription &&
                    howToOrder.description &&
                    renderSafeDescription(howToOrder.description)}

                  {hasHtoCta && howToOrder.ctaUrl && (
                    <div className="pt-1">
                      <a
                        href={howToOrder.ctaUrl}
                        target={howToOrder.ctaTarget === '_blank' ? '_blank' : undefined}
                        rel={howToOrder.ctaTarget === '_blank' ? 'noopener noreferrer' : undefined}
                        className="inline-flex items-center justify-center gap-2 w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-[#F4C41C] hover:bg-[#E0B212] text-black font-bold text-xs sm:text-sm shadow-2xs transition-colors"
                      >
                        {renderCtaIcon(howToOrder.ctaIcon)}
                        <span>{howToOrder.ctaText}</span>
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8 items-start">
                <div className="md:col-span-8 space-y-4">
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 mb-2 font-sans">
                      Product Description
                    </h3>
                    {product.description ? (
                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed font-sans whitespace-pre-line">
                        {product.description}
                      </p>
                    ) : (
                      <p className="text-xs sm:text-sm text-slate-500 italic font-sans">
                        Commercial print product engineered to ISO 12647 standards with automated pre-flight verification and shop-floor scheduling.
                      </p>
                    )}
                  </div>

                  {Array.isArray(product.keyPoints) && product.keyPoints.length > 0 && (
                    <div className="pt-2">
                      <h4 className="text-sm sm:text-base font-bold text-slate-900 mb-2.5 font-sans">
                        Key Highlights
                      </h4>
                      <div className="space-y-2 text-xs sm:text-sm text-slate-700">
                        {product.keyPoints.map((point, idx) => (
                          <div key={idx} className="flex items-start gap-2">
                            <span className="text-[#F4C41C] font-bold leading-snug shrink-0">✓</span>
                            <span className="leading-snug">{point}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Specification Metadata Card */}
                <div className="md:col-span-4 bg-slate-50 rounded-xl p-4 sm:p-5 border border-slate-200/90 space-y-3 font-sans">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 font-sans">
                    Quick Specifications
                  </h4>
                  <div className="space-y-2 text-xs divide-y divide-slate-200">
                    <div className="flex justify-between py-1.5">
                      <span className="text-slate-500">Category</span>
                      <span className="font-semibold text-slate-900 text-right">
                        {product.category?.name || 'Commercial Print'}
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5">
                      <span className="text-slate-500">SKU</span>
                      <span className="font-mono font-semibold text-slate-900">{product.sku}</span>
                    </div>
                    <div className="flex justify-between py-1.5">
                      <span className="text-slate-500">Turnaround</span>
                      <span className="font-semibold text-slate-900">
                        {product.productionDays} Business Days
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5">
                      <span className="text-slate-500">Min Order Qty</span>
                      <span className="font-semibold text-slate-900">{product.minQuantity} units</span>
                    </div>
                    {product.defaultSize && (
                      <div className="flex justify-between py-1.5">
                        <span className="text-slate-500">Default Size</span>
                        <span className="font-semibold text-slate-900">{product.defaultSize}</span>
                      </div>
                    )}
                    <div className="flex justify-between py-1.5">
                      <span className="text-slate-500">Color Standard</span>
                      <span className="font-semibold text-slate-900">CMYK / ISO 12647</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: DESIGN GUIDELINES */}
          {activeTab === 'guidelines' && (
            <div className="space-y-5 sm:space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-100">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 font-sans">
                    Artwork & Press Design Guidelines
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 font-sans">
                    Follow these guidelines to guarantee accurate colors, sharp text, and precise bleed margins on press.
                  </p>
                </div>

                {resolvedGuidelinesPdfUrl && (
                  <button
                    type="button"
                    onClick={handleDownloadGuidelines}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-[8px] border border-slate-300 transition-colors self-start sm:self-auto cursor-pointer shrink-0"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-700 shrink-0" />
                    <span>Download Guidelines</span>
                  </button>
                )}
              </div>

              {/* If owner added custom guidelines in backend, render them cleanly */}
              {product.designGuidelines?.trim() ? (
                <div className="p-4 sm:p-5 bg-slate-50 rounded-xl border border-slate-200">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 mb-2 font-sans">
                    Product-Specific Instructions
                  </h4>
                  <pre className="text-xs sm:text-sm text-slate-800 font-mono whitespace-pre-wrap leading-relaxed">
                    {product.designGuidelines}
                  </pre>
                </div>
              ) : (
                /* Structured 6-point visual guidelines grid */
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                  {GUIDELINE_POINTS.map((item) => (
                    <div
                      key={item.step}
                      className="p-3.5 sm:p-4 bg-slate-50 rounded-xl border border-slate-200/90 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-slate-900 text-[#F4C41C] text-[11px] sm:text-xs font-bold flex items-center justify-center shrink-0">
                            {item.step}
                          </span>
                          <span className="font-bold text-xs sm:text-sm text-slate-900 font-sans">
                            {item.title}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-slate-800 font-sans mb-1.5">
                          {item.detail}
                        </p>
                        <p className="text-[11.5px] text-slate-500 font-sans leading-snug">
                          {item.tip}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Supported File Formats Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 sm:p-4 bg-amber-50/70 rounded-xl border border-amber-200 text-xs text-amber-900 font-sans">
                <div className="flex items-center gap-2">
                  <RiPrinterLine className="w-5 h-5 text-amber-800 shrink-0" />
                  <span>
                    <strong>Supported Formats:</strong> PDF, AI, PSD, CDR, TIFF, high-res PNG / JPG.
                  </span>
                </div>
                <div className="text-[11px] text-amber-800 font-medium">
                  Direct Pre-Press automated quality inspection upon upload
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ======================================================== */}
      {/* 2. SIMILAR PRODUCTS SECTION (Single Clean Header)        */}
      {/* ======================================================== */}
      {similarProducts.length > 0 && (
        <section className="py-6 sm:py-8 border-t border-slate-100 w-full max-w-full overflow-hidden">
          <div className="store-container">
            {/* Section Heading: Vertical yellow indicator + bold title on left, "View All ->" on right */}
            <div className="flex items-center justify-between gap-3 mb-4 sm:mb-5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-1.5 h-6 rounded-full bg-[#F4C41C] shrink-0"
                  aria-hidden="true"
                />
                <h2 className="text-lg sm:text-2xl font-bold text-neutral-950 tracking-tight font-sans truncate">
                  Similar Products
                </h2>
              </div>

              <Link
                href={product.category?.slug ? `/products?category=${product.category.slug}` : '/products'}
                className="group inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-neutral-800 hover:text-black transition-colors whitespace-nowrap shrink-0 font-sans"
              >
                <span>View All</span>
                <span
                  className="text-base font-bold leading-none transition-transform group-hover:translate-x-1"
                  style={{ color: '#F4C41C' }}
                  aria-hidden="true"
                >
                  →
                </span>
              </Link>
            </div>

            {/* Carousel Container */}
            <div className="relative group/carousel">
              {canScrollLeft && (
                <button
                  type="button"
                  onClick={() => scroll('left')}
                  aria-label="Scroll left"
                  className="hidden md:flex absolute -left-3 sm:-left-4 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white shadow-md border border-neutral-200 items-center justify-center text-neutral-800 hover:bg-neutral-50 hover:scale-105 active:scale-95 transition-all cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4 stroke-[2.2]" />
                </button>
              )}

              {/* Horizontally scrollable row with touch swipe and snap */}
              <div
                ref={scrollRef}
                className="flex flex-nowrap items-stretch gap-3 sm:gap-4 overflow-x-auto scroll-smooth py-1 snap-x snap-mandatory [&::-webkit-scrollbar]:hidden"
                style={{
                  scrollbarWidth: 'none',
                  msOverflowStyle: 'none',
                  WebkitOverflowScrolling: 'touch',
                }}
              >
                {similarProducts.map((item, idx) => {
                  const primaryImage =
                    item.images?.find((img) => img.isPrimary)?.url ||
                    item.images?.[0]?.url ||
                    (item as any).image ||
                    null;

                  const pricing = resolveProductCardPricing(item);

                  return (
                    <div
                      key={item.id || idx}
                      className="flex-none snap-start w-[calc((100%-12px)/2)] sm:w-[calc((100%-2*16px)/3)] md:w-[calc((100%-3*16px)/4)] lg:w-[calc((100%-4*16px)/5)] lg:min-w-[calc((100%-4*16px)/5)]"
                    >
                      <ProductCard
                        id={item.id}
                        name={item.name}
                        subtitle={
                          item.keyPoints && item.keyPoints.length > 0
                            ? item.keyPoints.slice(0, 2).join(' • ')
                            : item.defaultSize || item.description || item.category?.name
                        }
                        categoryName={item.category?.name}
                        price={pricing.sellingPrice}
                        originalPrice={pricing.originalPrice}
                        discountPercent={pricing.discountPercent}
                        minQuantity={pricing.minQuantity}
                        quantityStep={item.quantityStep}
                        maxQuantity={item.maxQuantity}
                        href={`/products/${item.slug}`}
                        image={primaryImage}
                        badge={(item as any).badge || null}
                      />
                    </div>
                  );
                })}
              </div>

              {canScrollRight && (
                <button
                  type="button"
                  onClick={() => scroll('right')}
                  aria-label="Scroll right"
                  className="hidden md:flex absolute -right-3 sm:-right-4 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white shadow-md border border-neutral-200 items-center justify-center text-neutral-800 hover:bg-neutral-50 hover:scale-105 active:scale-95 transition-all cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4 stroke-[2.2]" />
                </button>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
