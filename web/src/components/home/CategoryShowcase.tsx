'use client';

import React, { useRef, useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Package } from 'lucide-react';
import { api, ProductCategoryItem, resolveImageUrl } from '@/lib/api';

const resolveCategoryAsset = (url?: string | null): string | null => {
  if (!url || !url.trim()) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('/images/')) return trimmed;
  return resolveImageUrl(trimmed);
};

export function CategoryShowcase() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [categories, setCategories] = useState<ProductCategoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let isMounted = true;
    api
      .getCategories()
      .then((data) => {
        if (!isMounted) return;
        const list = Array.isArray(data) ? data : [];
        // Show only active main categories, preserving backend sortOrder
        const activeList = list.filter((c) => c.isActive !== false && !c.parentId);
        setCategories(activeList);
      })
      .catch((err) => {
        console.warn('Failed to load categories for showcase:', err);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const checkScroll = useCallback(() => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      setCanScrollLeft(scrollLeft > 8);
      setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 8);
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
  }, [categories, checkScroll]);

  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const containerWidth = scrollRef.current.clientWidth;
      const scrollAmount = direction === 'left' ? -containerWidth * 0.75 : containerWidth * 0.75;
      scrollRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  if (!isLoading && categories.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Shop by Category"
      className="py-5 sm:py-7 w-full max-w-full overflow-hidden"
    >
      <div className="store-container">
        {/* Section Heading: "Shop by Category" left, "View All ->" right */}
        <div className="flex items-center justify-between gap-3 mb-4 sm:mb-5">
          <h2 className="text-lg sm:text-2xl font-bold text-neutral-900 tracking-tight font-sans">
            Shop by Category
          </h2>

          <Link
            href="/products"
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

        {/* Category Row Container with Subtle Previous/Next Navigation Arrows */}
        <div className="relative group/catrow">
          {canScrollLeft && (
            <button
              type="button"
              onClick={() => scroll('left')}
              aria-label="Previous categories"
              className="hidden md:flex absolute -left-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white border border-neutral-200 shadow-md items-center justify-center text-neutral-700 hover:text-black hover:bg-neutral-50 transition-all cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4 stroke-[2.2]" />
            </button>
          )}

          {/* Single Horizontal Row: 6 visible on desktop, 4 on tablet, 2 on mobile, 16px gap */}
          {isLoading ? (
            <div className="flex flex-nowrap items-stretch gap-4 overflow-hidden py-1">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="flex-none w-[calc((100%-16px)/2)] md:w-[calc((100%-3*16px)/4)] lg:w-[calc((100%-5*16px)/6)] bg-white rounded-[16px] border border-neutral-200/70 p-3 h-[176px] sm:h-[188px] lg:h-[196px] animate-pulse flex flex-col items-center justify-between"
                >
                  <div className="w-20 h-20 sm:w-24 sm:h-24 bg-neutral-100 rounded-xl" />
                  <div className="w-20 h-3.5 bg-neutral-100 rounded" />
                </div>
              ))}
            </div>
          ) : (
            <div
              ref={scrollRef}
              className="flex flex-nowrap items-stretch gap-4 overflow-x-auto scroll-smooth py-1 [&::-webkit-scrollbar]:hidden"
              style={{
                scrollbarWidth: 'none',
                msOverflowStyle: 'none',
              }}
            >
              {categories.map((cat) => {
                const resolvedImg = resolveCategoryAsset(cat.image);
                const isBroken = !resolvedImg || failedImages[cat.id];

                return (
                  <Link
                    key={cat.id}
                    href={`/products?category=${encodeURIComponent(cat.slug || cat.id)}`}
                    className="group flex-none w-[calc((100%-16px)/2)] md:w-[calc((100%-3*16px)/4)] lg:w-[calc((100%-5*16px)/6)] bg-white rounded-[16px] border border-neutral-200/75 shadow-[0_2px_8px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_20px_rgba(0,0,0,0.08)] hover:border-neutral-300 hover:-translate-y-0.5 transition-all duration-200 overflow-hidden flex flex-col touch-manipulation select-none cursor-pointer"
                  >
                    {/* Fixed-Height Category Image at Top (No Cropping or Stretching) */}
                    <div className="w-full h-[120px] sm:h-[132px] lg:h-[140px] shrink-0 bg-neutral-50 flex items-center justify-center overflow-hidden p-2 border-b border-neutral-100">
                      {!isBroken && resolvedImg ? (
                        <img
                          src={resolvedImg}
                          alt={cat.name}
                          className="w-full h-full object-contain transition-transform duration-300 ease-out group-hover:scale-105 motion-reduce:transform-none"
                          loading="lazy"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [cat.id]: true }))
                          }
                        />
                      ) : (
                        <Package
                          className="w-10 h-10 sm:w-12 sm:h-12 text-neutral-300 group-hover:text-neutral-400 transition-colors"
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    {/* Fixed-Height Category Name Centered Below (max 2 lines) */}
                    <div className="w-full h-[52px] shrink-0 px-2.5 bg-white flex items-center justify-center">
                      <span className="text-center text-xs sm:text-[13px] lg:text-[13.5px] font-bold text-neutral-950 group-hover:text-black leading-tight line-clamp-2 font-sans tracking-tight transition-colors">
                        {cat.name}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          {canScrollRight && (
            <button
              type="button"
              onClick={() => scroll('right')}
              aria-label="Next categories"
              className="hidden md:flex absolute -right-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white border border-neutral-200 shadow-md items-center justify-center text-neutral-700 hover:text-black hover:bg-neutral-50 transition-all cursor-pointer"
            >
              <ChevronRight className="w-4 h-4 stroke-[2.2]" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
