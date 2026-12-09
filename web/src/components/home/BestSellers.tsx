'use client';

import React, { useRef, useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { ProductCard } from '@/components/ui';

export interface BestSellerProduct {
  id: string;
  name: string;
  subtitle: string;
  price: number;
  pricePrefix?: string;
  href: string;
  image: string;
  tag?: string;
  slug?: string;
}

export const BEST_SELLER_PRODUCTS: BestSellerProduct[] = [];

export function BestSellers() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const checkScrollState = () => {
    if (!scrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
    setCanScrollLeft(scrollLeft > 6);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 6);
  };

  useEffect(() => {
    checkScrollState();
    const el = scrollRef.current;
    if (el) {
      el.addEventListener('scroll', checkScrollState, { passive: true });
      window.addEventListener('resize', checkScrollState);
      return () => {
        el.removeEventListener('scroll', checkScrollState);
        window.removeEventListener('resize', checkScrollState);
      };
    }
  }, []);

  const handleScroll = (direction: 'left' | 'right') => {
    if (!scrollRef.current) return;
    const container = scrollRef.current;
    // Scroll by roughly 2 cards
    const step = (container.clientWidth / 5) * 2;
    container.scrollBy({
      left: direction === 'left' ? -step : step,
      behavior: 'smooth',
    });
  };

  return (
    <section className="bg-white py-12 sm:py-16 lg:py-20 border-b border-neutral-200/70 w-full max-w-full overflow-hidden">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header: Title & Subtitle on Left, Scroll Controls & View All on Right */}
        <div className="flex items-start sm:items-center justify-between gap-3 mb-4 sm:mb-6">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg sm:text-2xl font-bold tracking-tight text-neutral-900 font-sans">
              Best Sellers
            </h2>
            <p className="text-[11px] sm:text-xs text-neutral-500 mt-0.5 leading-tight sm:leading-normal line-clamp-1 sm:line-clamp-none font-sans">
              Top performing and highest rated print essentials
            </p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0 pt-0.5 sm:pt-0">
            {/* Desktop / Tablet Scroll Controls */}
            <div className="hidden sm:flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleScroll('left')}
                disabled={!canScrollLeft}
                aria-label="Scroll left"
                className={`w-7 h-7 rounded-full border flex items-center justify-center transition-all ${
                  canScrollLeft
                    ? 'border-neutral-300 text-neutral-800 hover:bg-neutral-100 hover:border-neutral-400 active:scale-95 cursor-pointer'
                    : 'border-neutral-200 text-neutral-300 cursor-not-allowed opacity-40'
                }`}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleScroll('right')}
                disabled={!canScrollRight}
                aria-label="Scroll right"
                className={`w-7 h-7 rounded-full border flex items-center justify-center transition-all ${
                  canScrollRight
                    ? 'border-neutral-300 text-neutral-800 hover:bg-neutral-100 hover:border-neutral-400 active:scale-95 cursor-pointer'
                    : 'border-neutral-200 text-neutral-300 cursor-not-allowed opacity-40'
                }`}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* View All Link */}
            <Link
              href="/products"
              className="group inline-flex items-center gap-1 text-[11.5px] sm:text-sm font-bold text-neutral-800 hover:text-black transition-colors whitespace-nowrap bg-neutral-100 sm:bg-transparent px-2.5 py-1 sm:p-0 rounded-full sm:rounded-none"
            >
              <span>View all</span>
              <span className="hidden sm:inline"> bestsellers</span>
              <ArrowRight className="w-3.5 h-3.5 stroke-[2.2] transition-transform duration-150 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>

        {/* 1 Row with 2.45 cards on mobile, 3 on tablet, 5 on desktop */}
        <div
          ref={scrollRef}
          className="flex flex-nowrap gap-2.5 sm:gap-4 lg:gap-4 overflow-x-auto scroll-smooth scrollbar-none snap-x snap-mandatory pb-3 pt-1 -mx-4 px-4 sm:mx-0 sm:px-0"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {BEST_SELLER_PRODUCTS.map((prod) => (
            <div
              key={prod.id}
              className="flex-shrink-0 snap-start w-[calc((100vw-36px)/2.45)] min-w-[calc((100vw-36px)/2.45)] max-w-[calc((100vw-36px)/2.45)] sm:w-[calc((100%-2*16px)/3)] sm:min-w-[calc((100%-2*16px)/3)] sm:max-w-none lg:w-[calc((100%-4*16px)/5)] lg:min-w-[calc((100%-4*16px)/5)]"
            >
              <ProductCard
                id={prod.id}
                name={prod.name}
                description={prod.subtitle}
                price={prod.price}
                pricePrefix={prod.pricePrefix}
                href={prod.href}
                image={prod.image}
                tag={prod.tag}
                actionText="Order Now"
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

