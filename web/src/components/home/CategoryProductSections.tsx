'use client';

import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { api, DynamicProduct, ProductCategoryItem } from '@/lib/api';
import { resolveProductCardPricing } from '@/lib/product-pricing';
import { useSiteSettings } from '@/lib/site-settings';
import { ProductCard } from '@/components/ui';

export interface DisplayProduct {
  id: string;
  name: string;
  slug: string;
  subtitle?: string;
  categoryName?: string;
  price: number | string;
  originalPrice?: number | string;
  discountPercent?: number;
  minQuantity: number;
  quantityStep?: number | null;
  maxQuantity?: number;
  image?: string | null;
}

interface CategoryRowData {
  id: string;
  name: string;
  slug: string;
  products: DisplayProduct[];
}

/**
 * Single Category Horizontal Carousel Section
 * - Left: vertical yellow indicator + bold section title
 * - Right: "View All ->" with yellow arrow
 * - Single horizontal row: 2 on mobile, 3-4 on tablet, 5 on standard desktop, 6 on large desktop
 */
function CategoryCarouselSection({ category }: { category: CategoryRowData }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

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
  }, [checkScroll, category.products]);

  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const containerWidth = scrollRef.current.clientWidth;
      const scrollAmount = direction === 'left' ? -containerWidth * 0.75 : containerWidth * 0.75;
      scrollRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  if (!category.products || category.products.length === 0) {
    return null;
  }

  return (
    <section className="py-5 sm:py-7 border-b border-neutral-100 last:border-b-0 w-full max-w-full overflow-hidden">
      <div className="store-container">
        {/* Section Heading: Vertical yellow indicator + bold title on left, "View All ->" on right */}
        <div className="flex items-center justify-between gap-3 mb-4 sm:mb-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-1.5 h-6 rounded-full bg-[#F4C41C] shrink-0"
              aria-hidden="true"
            />
            <h2 className="text-lg sm:text-2xl font-bold text-neutral-950 tracking-tight font-sans truncate">
              {category.name}
            </h2>
          </div>

          <Link
            href={`/products?category=${encodeURIComponent(category.slug)}`}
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
          {/* Floating Left Arrow (Desktop & Tablet) */}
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

          {/* Single-row Horizontally Scrollable Products */}
          <div
            ref={scrollRef}
            className="flex flex-nowrap items-stretch gap-3 sm:gap-4 overflow-x-auto scroll-smooth py-1 snap-x snap-mandatory [&::-webkit-scrollbar]:hidden"
            style={{
              scrollbarWidth: 'none',
              msOverflowStyle: 'none',
              WebkitOverflowScrolling: 'touch',
            }}
          >
            {category.products.map((product, idx) => (
              <div
                key={product.id || `${category.id}-${idx}`}
                className="flex-none snap-start w-[calc((100%-12px)/2)] sm:w-[calc((100%-2*16px)/3)] md:w-[calc((100%-3*16px)/4)] lg:w-[calc((100%-4*16px)/5)] lg:min-w-[calc((100%-4*16px)/5)]"
              >
                <ProductCard
                  id={product.id}
                  name={product.name}
                  subtitle={product.subtitle}
                  categoryName={product.categoryName}
                  price={product.price}
                  originalPrice={product.originalPrice}
                  discountPercent={product.discountPercent}
                  minQuantity={product.minQuantity}
                  quantityStep={product.quantityStep}
                  maxQuantity={product.maxQuantity}
                  href={`/products/${product.slug}`}
                  image={product.image}
                  badge={(product as any).badge || null}
                />
              </div>
            ))}
          </div>

          {/* Floating Right Arrow (Desktop & Tablet) */}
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
  );
}

/**
 * Main CategoryProductSections Component
 * Fetches main categories from the backend and filters them based on
 * the Admin & OE Site Settings (`homeVisibleCategorySlugs`).
 * Each visible category renders a dedicated 5.5-card carousel.
 */
export function CategoryProductSections() {
  const { settings } = useSiteSettings();
  const [allCategories, setAllCategories] = useState<ProductCategoryItem[]>([]);
  const [allProducts, setAllProducts] = useState<DynamicProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      setIsLoading(true);
      try {
        const [categoriesRes, productsRes] = await Promise.all([
          api.getCategories().catch(() => [] as ProductCategoryItem[]),
          api.getProducts().catch(() => [] as DynamicProduct[]),
        ]);

        if (!isMounted) return;
        setAllCategories(Array.isArray(categoriesRes) ? categoriesRes : []);
        setAllProducts(Array.isArray(productsRes) ? productsRes : []);
      } catch (err) {
        console.warn('Failed to load category products:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadData();

    return () => {
      isMounted = false;
    };
  }, []);

  // Compute category sections based on backend data and Site Settings filter
  const categorySections = useMemo(() => {
    // Filter ONLY main categories from backend (top-level, !parentId)
    const mainCategories = allCategories
      .filter((cat) => !cat.parentId && cat.isActive !== false)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

    // Deduplicate categories by slug
    const seenSlugs = new Set<string>();
    const uniqueMainCats = mainCategories.filter((c) => {
      if (seenSlugs.has(c.slug)) return false;
      seenSlugs.add(c.slug);
      return true;
    });

    // Check Admin / OE Site Setting filter
    const visibleSlugs = settings.homeVisibleCategorySlugs;
    const isFilterConfigured = Array.isArray(visibleSlugs) && visibleSlugs.length > 0;

    const filteredMainCats = isFilterConfigured
      ? uniqueMainCats.filter((c) => visibleSlugs.includes(c.slug))
      : uniqueMainCats;

    // Group products under each visible main category (ONLY real backend products)
    const sections: CategoryRowData[] = filteredMainCats
      .map((cat) => {
        // Find backend products for this category or its subcategories
        const matchingBackendProds = allProducts.filter((prod) => {
          const prodCatId = prod.categoryId || prod.category?.id;
          const prodCatSlug = (prod.category?.slug || '').toLowerCase();
          const catSlug = cat.slug.toLowerCase();

          return prodCatId === cat.id || (prodCatSlug && prodCatSlug === catSlug);
        });

        // Convert ONLY actual backend products to DisplayProduct
        const backendDisplayProds: DisplayProduct[] = matchingBackendProds.map((p) => {
          const primaryImage =
            p.images?.find((img) => img.isPrimary)?.url ||
            p.images?.[0]?.url ||
            (p as any).image ||
            null;
          const specSubtitle =
            p.keyPoints && p.keyPoints.length > 0
              ? p.keyPoints.slice(0, 2).join(' • ')
              : p.defaultSize || p.description || cat.name;

          const pricing = resolveProductCardPricing(p);

          return {
            id: p.id,
            name: p.name,
            slug: p.slug,
            subtitle: specSubtitle,
            categoryName: p.category?.name || cat.name,
            price: pricing.sellingPrice,
            originalPrice: pricing.originalPrice,
            discountPercent: pricing.discountPercent,
            minQuantity: pricing.minQuantity,
            quantityStep: p.quantityStep,
            maxQuantity: p.maxQuantity,
            image: primaryImage,
            badge: (p as any).badge || null,
          };
        });

        return {
          id: cat.id,
          name: cat.name,
          slug: cat.slug,
          products: backendDisplayProds,
        };
      })
      .filter((sec) => sec.products.length > 0);

    return sections;
  }, [allCategories, allProducts, settings.homeVisibleCategorySlugs]);

  if (isLoading) {
    return (
      <div className="py-6 bg-white">
        <div className="store-container animate-pulse space-y-8">
          {[1, 2].map((s) => (
            <div key={s} className="space-y-3">
              <div className="h-4 w-28 bg-[#F2E100]/40 rounded" />
              <div className="h-6 w-64 bg-neutral-200 rounded" />
              <div className="flex gap-3 overflow-hidden pt-1">
                {[1, 2, 3, 4, 5].map((c) => (
                  <div
                    key={c}
                    className="flex-none w-[calc((100%-12px)/2)] sm:w-[calc((100%-2*16px)/3)] md:w-[calc((100%-3*16px)/4)] lg:w-[calc((100%-4*16px)/5)] aspect-[3/4] bg-neutral-100 rounded-xl border border-neutral-200"
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // If no backend categories have products, do not render empty or dummy sections
  if (categorySections.length === 0) {
    return null;
  }

  return (
    <div className="bg-white w-full">
      {categorySections.map((category) => (
        <CategoryCarouselSection key={category.id} category={category} />
      ))}
    </div>
  );
}
