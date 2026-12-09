'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Instagram,
  Package,
  Play,
  X,
  Youtube,
} from 'lucide-react';
import { api, PublicWatchAndBuyVideo, resolveImageUrl } from '@/lib/api';
import { SiteSettings, useSiteSettings } from '@/lib/site-settings';

interface WatchAndBuySectionProps {
  initialSettings?: SiteSettings;
}

export function WatchAndBuySection({ initialSettings }: WatchAndBuySectionProps) {
  const { settings } = useSiteSettings(initialSettings);
  const [videos, setVideos] = useState<PublicWatchAndBuyVideo[]>([]);
  const [heading, setHeading] = useState<string>(
    initialSettings?.watchAndBuyHeading || 'WATCH & BUY',
  );
  const [enabled, setEnabled] = useState<boolean>(
    initialSettings?.watchAndBuyEnabled !== false,
  );
  const [loaded, setLoaded] = useState(false);

  // Carousel scroll & progress state
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  // Playback modal state
  const [activeVideo, setActiveVideo] = useState<PublicWatchAndBuyVideo | null>(null);
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const fetchWatchAndBuy = useCallback(async () => {
    try {
      const res = await api.getPublicWatchAndBuy();
      setEnabled(res.enabled !== false);
      if (res.heading) setHeading(res.heading);
      setVideos(Array.isArray(res.videos) ? res.videos : []);
    } catch {
      // Fail gracefully without breaking homepage
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    fetchWatchAndBuy();
    const handleUpdated = () => {
      fetchWatchAndBuy();
    };
    window.addEventListener('pb_watch_and_buy_updated', handleUpdated);
    return () => {
      window.removeEventListener('pb_watch_and_buy_updated', handleUpdated);
    };
  }, [fetchWatchAndBuy]);

  // Sync heading/enabled live if SiteSettings updates
  useEffect(() => {
    if (settings.watchAndBuyHeading) {
      setHeading(settings.watchAndBuyHeading);
    }
    if (typeof settings.watchAndBuyEnabled === 'boolean') {
      setEnabled(settings.watchAndBuyEnabled);
    }
  }, [settings.watchAndBuyHeading, settings.watchAndBuyEnabled]);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    const maxScroll = Math.max(0, scrollWidth - clientWidth);
    setCanScrollLeft(scrollLeft > 8);
    setCanScrollRight(maxScroll - scrollLeft > 8);
    setScrollProgress(maxScroll > 0 ? Math.min(1, Math.max(0, scrollLeft / maxScroll)) : 0);
  }, []);

  useEffect(() => {
    updateScrollState();
    const el = scrollRef.current;
    if (!el) return;
    el.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', updateScrollState);
    return () => {
      el.removeEventListener('scroll', updateScrollState);
      window.removeEventListener('resize', updateScrollState);
    };
  }, [updateScrollState, videos.length]);

  const scrollByPage = (direction: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    const amount = direction === 'left' ? -el.clientWidth * 0.8 : el.clientWidth * 0.8;
    el.scrollBy({ left: amount, behavior: 'smooth' });
  };

  // Modal keyboard, scroll lock, and focus restoration
  useEffect(() => {
    if (!activeVideo) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 30);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveVideo(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      lastTriggerRef.current?.focus();
    };
  }, [activeVideo]);

  if (!loaded || !enabled || videos.length === 0) {
    return null;
  }

  const isVerticalEmbed = (v: PublicWatchAndBuyVideo) => {
    if (v.platform === 'INSTAGRAM') return true;
    return (v.videoUrl || '').toLowerCase().includes('/shorts/');
  };

  const isScrollable = canScrollLeft || canScrollRight;

  return (
    <section
      aria-label={heading || 'WATCH & BUY'}
      className="py-8 sm:py-12 bg-white border-b border-neutral-100 w-full max-w-full overflow-hidden"
    >
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
        {/* Centered Section Heading */}
        <div className="flex flex-col items-center justify-center text-center mb-6 sm:mb-8">
          <h2 className="text-2xl sm:text-3xl lg:text-[32px] font-bold text-neutral-900 tracking-tight">
            {heading === 'WATCH & BUY' || heading === 'Watch & Buy' || !heading
              ? 'Loved by 75,000+ Indian brands'
              : heading}
          </h2>
        </div>

        {/* Horizontal Carousel Container */}
        <div className="relative group/carousel">
          {/* Desktop Left Arrow */}
          {canScrollLeft && (
            <button
              type="button"
              onClick={() => scrollByPage('left')}
              aria-label="Previous videos"
              className="hidden md:flex items-center justify-center w-10 h-10 rounded-full bg-white border border-neutral-200 text-black shadow-md hover:bg-[#F4C41C] hover:border-black transition-all absolute -left-3 lg:-left-5 top-[42%] -translate-y-1/2 z-20 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}

          {/* Desktop Right Arrow */}
          {canScrollRight && (
            <button
              type="button"
              onClick={() => scrollByPage('right')}
              aria-label="Next videos"
              className="hidden md:flex items-center justify-center w-10 h-10 rounded-full bg-white border border-neutral-200 text-black shadow-md hover:bg-[#F4C41C] hover:border-black transition-all absolute -right-3 lg:-right-5 top-[42%] -translate-y-1/2 z-20 cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}

          {/* Single-Row Snap Carousel */}
          <div
            ref={scrollRef}
            className="flex items-stretch gap-3 sm:gap-3.5 lg:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-smooth motion-reduce:scroll-auto pb-2"
          >
            {videos.map((video) => {
              const prod = video.product;
              const hasDiscount =
                prod &&
                prod.originalPrice &&
                prod.originalPrice > prod.sellingPrice &&
                prod.sellingPrice > 0;

              return (
                <article
                  key={video.id}
                  className="snap-start shrink-0 w-[calc((100%-14px)/2.2)] sm:w-[calc((100%-28px)/3)] lg:w-[calc((100%-48px)/4)] xl:w-[calc((100%-64px)/5)] bg-white rounded-xl border border-neutral-200/80 shadow-[0_2px_10px_rgba(0,0,0,0.04)] hover:shadow-[0_6px_20px_rgba(0,0,0,0.08)] transition-shadow duration-200 flex flex-col overflow-hidden"
                >
                  {/* Video 9:16 Thumbnail Area */}
                  <div className="relative aspect-[9/16] w-full bg-neutral-900 rounded-t-xl overflow-hidden">
                    {resolveImageUrl(video.thumbnailUrl) ? (
                      <img
                        src={resolveImageUrl(video.thumbnailUrl)}
                        alt={video.title || prod?.name || 'Watch & Buy Video'}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-neutral-900 text-white/80 p-4 text-center">
                        {video.platform === 'INSTAGRAM' ? (
                          <Instagram className="w-8 h-8 mb-2 text-white" />
                        ) : (
                          <Youtube className="w-8 h-8 mb-2 text-white" />
                        )}
                        {video.title && (
                          <span className="text-xs font-medium line-clamp-2 text-white/90">
                            {video.title}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Subtle Gradient Overlay */}
                    <div
                      className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-black/10 pointer-events-none"
                      aria-hidden="true"
                    />

                    {/* Centered Play Button Overlay */}
                    <button
                      type="button"
                      onClick={(e) => {
                        lastTriggerRef.current = e.currentTarget;
                        setActiveVideo(video);
                      }}
                      aria-label={`Play video: ${video.title || prod?.name || 'Product Showcase'}`}
                      className="absolute inset-0 w-full h-full flex items-center justify-center cursor-pointer group/play focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F4C41C]"
                    >
                      <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-white/95 text-black flex items-center justify-center shadow-lg group-hover/play:scale-110 group-hover/play:bg-[#F4C41C] transition-all duration-150">
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </span>
                    </button>
                  </div>

                  {/* Linked Product Area (Only shown when an active/published product is linked) */}
                  {prod && (
                    <Link
                      href={`/products/${encodeURIComponent(prod.slug)}`}
                      className="p-2.5 sm:p-3 flex items-center gap-2.5 bg-white hover:bg-neutral-50 transition-colors border-t border-neutral-100 mt-auto"
                    >
                      <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg bg-neutral-50 border border-neutral-200/80 overflow-hidden shrink-0 flex items-center justify-center">
                        {resolveImageUrl(prod.imageUrl) ? (
                          <img
                            src={resolveImageUrl(prod.imageUrl)}
                            alt={prod.name}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Package className="w-4 h-4 text-neutral-400" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="text-[12px] sm:text-[13px] font-semibold text-neutral-900 truncate leading-tight">
                          {prod.name}
                        </div>
                        <div className="flex items-baseline gap-1.5 flex-wrap mt-0.5">
                          <span className="text-[12px] sm:text-[13px] font-bold text-black">
                            ₹{Number(prod.sellingPrice || 0).toLocaleString('en-IN')}
                          </span>
                          {hasDiscount && prod.originalPrice && (
                            <span className="text-[10px] sm:text-[11px] text-neutral-400 line-through">
                              ₹{Number(prod.originalPrice).toLocaleString('en-IN')}
                            </span>
                          )}
                          {hasDiscount && prod.discountPercent && prod.discountPercent > 0 && (
                            <span className="text-[10px] font-bold text-emerald-700">
                              {prod.discountPercent}% OFF
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </div>

      {/* Responsive Video Playback Modal */}
      {activeVideo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeVideo.title || activeVideo.product?.name || 'Watch & Buy Video'}
          className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-xs"
          onClick={() => setActiveVideo(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`relative bg-black rounded-2xl overflow-hidden shadow-2xl border border-white/15 flex flex-col w-full ${
              isVerticalEmbed(activeVideo)
                ? 'max-w-[380px] max-h-[90vh]'
                : 'max-w-3xl max-h-[90vh]'
            }`}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 px-4 py-3 bg-neutral-950 text-white border-b border-white/10">
              <div className="flex items-center gap-2 min-w-0">
                {activeVideo.platform === 'INSTAGRAM' ? (
                  <Instagram className="w-4 h-4 text-[#F4C41C] shrink-0" />
                ) : (
                  <Youtube className="w-4 h-4 text-[#F4C41C] shrink-0" />
                )}
                <span className="text-xs sm:text-sm font-semibold truncate">
                  {activeVideo.title || activeVideo.product?.name || 'Watch & Buy'}
                </span>
              </div>

              <button
                ref={closeBtnRef}
                type="button"
                onClick={() => setActiveVideo(null)}
                aria-label="Close video modal"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-[#F4C41C] hover:text-black text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Embedded Player (Lazy loaded on click) */}
            <div
              className={`w-full bg-black flex items-center justify-center ${
                isVerticalEmbed(activeVideo)
                  ? 'aspect-[9/16] max-h-[68vh]'
                  : 'aspect-video max-h-[70vh]'
              }`}
            >
              {activeVideo.embedUrl ? (
                <iframe
                  src={activeVideo.embedUrl}
                  title={activeVideo.title || activeVideo.product?.name || 'Video Player'}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              ) : (
                <div className="p-6 text-center text-white space-y-3">
                  <p className="text-sm text-neutral-300">
                    Video embedding is unavailable for this link.
                  </p>
                  <a
                    href={activeVideo.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F4C41C] text-black text-xs font-bold"
                  >
                    Watch on {activeVideo.platform === 'INSTAGRAM' ? 'Instagram' : 'YouTube'}
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>

            {/* Modal Footer: Linked Product CTA + External Fallback */}
            <div className="px-4 py-3 bg-neutral-950 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
              {activeVideo.product ? (
                <Link
                  href={`/products/${encodeURIComponent(activeVideo.product.slug)}`}
                  onClick={() => setActiveVideo(null)}
                  className="flex items-center gap-2.5 min-w-0 flex-1 group/prod"
                >
                  <div className="w-9 h-9 rounded-lg bg-white overflow-hidden shrink-0">
                    {resolveImageUrl(activeVideo.product.imageUrl) && (
                      <img
                        src={resolveImageUrl(activeVideo.product.imageUrl)}
                        alt={activeVideo.product.name}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white group-hover/prod:text-[#F4C41C] truncate">
                      {activeVideo.product.name}
                    </div>
                    <div className="text-xs font-bold text-[#F4C41C]">
                      ₹{Number(activeVideo.product.sellingPrice || 0).toLocaleString('en-IN')}
                    </div>
                  </div>
                </Link>
              ) : (
                <div />
              )}

              <a
                href={activeVideo.videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold transition-colors shrink-0"
              >
                <span>
                  Watch on {activeVideo.platform === 'INSTAGRAM' ? 'Instagram' : 'YouTube'}
                </span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
