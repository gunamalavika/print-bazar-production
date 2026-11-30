'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  RiInformationLine,
  RiStackLine,
  RiFileTextLine,
  RiCheckLine,
  RiFileCopyLine,
  RiCheckDoubleLine,
  RiPrinterLine,
} from 'react-icons/ri';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DynamicProduct, api } from '@/lib/api';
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
  const [activeTab, setActiveTab] = useState<'overview' | 'options' | 'guidelines'>('overview');
  const [copied, setCopied] = useState(false);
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
      (p) => p.id !== product.id && p.isActive !== false && p.status === 'PUBLISHED'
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

  // Active guidelines text
  const guidelinesText = product.designGuidelines?.trim() || DEFAULT_DESIGN_GUIDELINES;

  // Copy guidelines handler
  const handleCopyGuidelines = () => {
    navigator.clipboard.writeText(guidelinesText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="w-full bg-white mt-8 sm:mt-10">
      {/* ======================================================== */}
      {/* 1. PRODUCT SPECIFICATION & GUIDELINES TABS              */}
      {/* ======================================================== */}
      <section className="mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8 py-6 sm:py-8 border-t border-slate-200">
        {/* Tab Navigation Pill Bar */}
        <div className="flex items-center gap-1.5 sm:gap-2 border-b border-slate-200 pb-px overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`flex items-center gap-1.5 sm:gap-2 py-2.5 sm:py-3 px-3 sm:px-4 text-xs sm:text-sm font-bold border-b transition-all whitespace-nowrap cursor-pointer rounded-t-[8px] ${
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
            onClick={() => setActiveTab('options')}
            className={`flex items-center gap-1.5 sm:gap-2 py-2.5 sm:py-3 px-3 sm:px-4 text-xs sm:text-sm font-bold border-b transition-all whitespace-nowrap cursor-pointer rounded-t-[8px] ${
              activeTab === 'options'
                ? 'border-black text-black bg-slate-50'
                : 'border-transparent text-slate-500 hover:text-slate-900 hover:bg-slate-50/50'
            }`}
          >
            <RiStackLine className="w-4 h-4" />
            <span>Options & Materials</span>
            {product.optionGroups && product.optionGroups.length > 0 && (
              <span className="ml-1 text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded-full font-semibold">
                {product.optionGroups.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('guidelines')}
            className={`flex items-center gap-1.5 sm:gap-2 py-2.5 sm:py-3 px-3 sm:px-4 text-xs sm:text-sm font-bold border-b transition-all whitespace-nowrap cursor-pointer rounded-t-[8px] ${
              activeTab === 'guidelines'
                ? 'border-black text-black bg-slate-50'
                : 'border-transparent text-slate-500 hover:text-slate-900 hover:bg-slate-50/50'
            }`}
          >
            <RiFileTextLine className="w-4 h-4" />
            <span>Design Guidelines</span>
          </button>
        </div>

        {/* Tab Content Panels */}
        <div className="pt-5 sm:pt-6">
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

                  {/* Highlights / Key Points */}
                  {product.keyPoints && product.keyPoints.length > 0 && (
                    <div className="pt-4 border-t border-slate-100">
                      <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2.5 font-sans">
                        Key Features & Press Specs
                      </h4>
                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 font-sans">
                        {product.keyPoints.map((point, idx) => (
                          <li key={idx} className="flex items-start gap-2 bg-slate-50 p-2.5 rounded-[8px] border border-slate-100">
                            <RiCheckLine className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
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

          {/* TAB 2: OPTIONS & MATERIALS */}
          {activeTab === 'options' && (
            <div className="space-y-5 sm:space-y-6">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 mb-1 font-sans">
                  Materials & Available Options
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 font-sans">
                  All materials, paper stocks, coatings, and finishes configured for this product.
                </p>
              </div>

              {product.optionGroups && product.optionGroups.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                  {product.optionGroups
                    .filter((g) => g.isActive !== false)
                    .map((group) => (
                      <div
                        key={group.id}
                        className="p-3.5 sm:p-4 bg-slate-50 rounded-xl border border-slate-200/90 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="font-bold text-xs sm:text-sm text-slate-900 font-sans">
                              {group.name}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400 bg-white px-2 py-0.5 rounded border border-slate-200">
                              {group.code}
                            </span>
                          </div>
                          {group.description && (
                            <p className="text-xs text-slate-500 mb-2.5 font-sans">
                              {group.description}
                            </p>
                          )}
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {group.options && group.options.length > 0 ? (
                              group.options
                                .filter((opt) => opt.isActive !== false)
                                .map((opt) => (
                                  <span
                                    key={opt.id}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-xs font-sans ${
                                      opt.isDefault
                                        ? 'bg-amber-100 text-amber-900 border border-amber-300 font-semibold'
                                        : 'bg-white text-slate-700 border border-slate-200'
                                    }`}
                                  >
                                    {opt.isDefault && (
                                      <RiCheckLine className="w-3 h-3 text-amber-700" />
                                    )}
                                    <span>{opt.label}</span>
                                  </span>
                                ))
                            ) : (
                              <span className="text-xs text-slate-400 italic">
                                Standard specification
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                <div className="p-6 bg-slate-50 rounded-xl border border-slate-200 text-center max-w-xl mx-auto">
                  <RiStackLine className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <h4 className="text-sm font-bold text-slate-800 font-sans">
                    Standard Commercial Materials
                  </h4>
                  <p className="text-xs text-slate-500 mt-1 font-sans">
                    Engineered using premium commercial-grade substrates with ISO-calibrated finishing. Configure quantities and sizes in the configurator above.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: DESIGN GUIDELINES */}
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

                <button
                  type="button"
                  onClick={handleCopyGuidelines}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-[8px] border border-slate-300 transition-colors self-start sm:self-auto cursor-pointer"
                >
                  {copied ? (
                    <>
                      <RiCheckDoubleLine className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700">Copied to Clipboard!</span>
                    </>
                  ) : (
                    <>
                      <RiFileCopyLine className="w-3.5 h-3.5 text-slate-600" />
                      <span>Copy Guidelines</span>
                    </>
                  )}
                </button>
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
                          <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-slate-900 text-[#FFED00] text-[11px] sm:text-xs font-bold flex items-center justify-center shrink-0">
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
          <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
            {/* Section Heading: Vertical yellow indicator + bold title on left, "View All ->" on right */}
            <div className="flex items-center justify-between gap-3 mb-4 sm:mb-5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-1.5 h-6 rounded-full bg-[#FFED00] shrink-0"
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
                  style={{ color: '#EAB308' }}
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
                className="flex flex-nowrap items-stretch gap-3 sm:gap-4 overflow-x-auto scroll-smooth py-1 snap-x snap-mandatory touch-pan-x [&::-webkit-scrollbar]:hidden"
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
                    null;

                  return (
                    <div
                      key={item.id || idx}
                      className="flex-none snap-start w-[calc((100%-12px)/2)] sm:w-[calc((100%-2*16px)/3)] md:w-[calc((100%-3*16px)/4)] lg:w-[calc((100%-4*16px)/5)] xl:w-[calc((100%-5*16px)/6)]"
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
                        price={Number(item.basePrice) || 0}
                        originalPrice={(item as any).originalPrice || (item as any).compareAtPrice || undefined}
                        minQuantity={item.minQuantity || 1}
                        quantityStep={item.quantityStep}
                        maxQuantity={item.maxQuantity}
                        href={`/products/${item.slug}`}
                        image={primaryImage}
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
