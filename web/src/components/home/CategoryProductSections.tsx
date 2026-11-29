'use client';

import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, Heart } from 'lucide-react';
import { api, DynamicProduct, ProductCategoryItem, resolveImageUrl } from '@/lib/api';
import { useSiteSettings } from '@/lib/site-settings';
import { useWishlist } from '@/lib/wishlist';

export interface DisplayProduct {
  id: string;
  name: string;
  slug: string;
  price: number | string;
  minQuantity: number;
  image: string;
  badge?: string;
}

interface CategoryRowData {
  id: string;
  name: string;
  slug: string;
  eyebrow: string;
  description: string;
  products: DisplayProduct[];
}

const CATEGORY_EYEBROWS: Record<string, string> = {
  'visiting-cards': 'CORPORATE IDENTITY',
  'business-cards': 'CORPORATE IDENTITY',
  'packaging': 'CUSTOM PACKAGING',
  'signs-banners': 'HIGH-IMPACT DISPLAY',
  'marketing-materials': 'GROW YOUR BRAND',
  'corporate-apparel': 'TEAM & PROMO APPAREL',
  'stickers': 'BRANDING ESSENTIALS',
  'photo-gifts': 'MEMORIES MADE',
};

const CATEGORY_SUBTITLES: Record<string, string> = {
  'visiting-cards': 'High-impact cards with precision finish and premium paper stocks.',
  'business-cards': 'High-impact cards with precision finish and premium paper stocks.',
  'packaging': 'Handcrafted presentation boxes, mailers, and custom packaging.',
  'signs-banners': 'Durable roll-up standees and vinyl displays for events & retail.',
  'marketing-materials': 'Flyers, brochures, and marketing prints crafted to convert.',
  'corporate-apparel': 'Custom branded t-shirts, polos, and promotional workwear.',
  'stickers': 'Custom cut vinyl stickers, labels, and decals made to last.',
  'photo-gifts': "Turn memories into gifts they'll keep.",
};

function formatPrice(val: number | string): string {
  const num = typeof val === 'number' ? val : parseFloat(val);
  if (isNaN(num)) return '0';
  return num.toLocaleString('en-IN');
}

/**
 * Individual Product Card Component
 * Fully mobile responsive:
 * - Rounded-xl on mobile, rounded-2xl on desktop
 * - Square product image filling top of card
 * - Orange "Bestseller" pill badge on top-left of image
 * - Clean details below image: bold title, `from ₹{price}`, `Min.Qty : {minQty}`
 * - No bulky buttons; full card is clickable
 */
function ProductRowCard({ product }: { product: DisplayProduct }) {
  const { isWishlisted, toggleWishlist } = useWishlist();
  const wishlisted = isWishlisted(product.id, product.slug);
  const [imgSrc, setImgSrc] = useState(
    product.image ? resolveImageUrl(product.image) : '/images/home/prod-cards.jpg'
  );

  const handleWishlistClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(product.id, product.slug);
  };

  return (
    <Link
      href={`/products/${product.slug}`}
      className="group relative flex flex-col h-full bg-white rounded-xl sm:rounded-2xl border border-neutral-200/90 overflow-hidden hover:border-neutral-300 hover:shadow-lg transition-all duration-200 font-sans"
    >
      {/* Top Image Container (aspect-square) */}
      <div className="relative w-full aspect-square bg-[#F8F9FA] overflow-hidden">
        {/* Top-Left Badge: e.g. "Bestseller" */}
        {product.badge && (
          <div className="absolute top-1.5 left-1.5 sm:top-2.5 sm:left-2.5 z-10 pointer-events-none">
            <span className="inline-block bg-[#F97316] text-white text-[9.5px] sm:text-[11px] font-semibold px-2 sm:px-2.5 py-0.5 rounded-full shadow-sm tracking-tight font-sans">
              {product.badge}
            </span>
          </div>
        )}

        {/* Top-Right Circular Wishlist Button */}
        <button
          type="button"
          onClick={handleWishlistClick}
          aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          className="absolute top-1.5 right-1.5 sm:top-2.5 sm:right-2.5 z-10 h-7 w-7 sm:h-8 sm:w-8 rounded-full bg-white/90 backdrop-blur-xs hover:bg-white text-neutral-400 hover:text-black flex items-center justify-center border border-neutral-200/80 shadow-2xs transition-transform active:scale-90"
        >
          <Heart
            className={`h-3.5 w-3.5 sm:h-4 sm:w-4 transition-colors ${
              wishlisted
                ? 'fill-[#FFED00] text-black stroke-[2.2]'
                : 'text-neutral-400 group-hover:text-black'
            }`}
          />
        </button>

        <Image
          src={imgSrc}
          alt={product.name}
          fill
          sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 18vw"
          className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-300"
          onError={() => {
            setImgSrc('/images/home/prod-cards.jpg');
          }}
        />
      </div>

      {/* Bottom Content Area */}
      <div className="p-2.5 sm:p-4 flex flex-col flex-1 justify-between bg-white">
        <div>
          <h3 className="font-bold text-neutral-900 text-[12px] sm:text-[14px] leading-tight sm:leading-snug line-clamp-2 min-h-[2rem] sm:min-h-[2.4rem] group-hover:text-black font-sans">
            {product.name}
          </h3>

          {/* Price Line: from ₹{price} */}
          <div className="mt-1.5 sm:mt-2 text-[10.5px] sm:text-xs text-neutral-600 font-sans">
            from{' '}
            <span className="font-bold text-neutral-900 text-xs sm:text-[15px] font-sans">
              ₹{formatPrice(product.price)}
            </span>
          </div>

          {/* Min Quantity Line: Min.Qty : {minQty} */}
          <div className="text-[10px] sm:text-[11.5px] text-neutral-500 font-medium mt-0.5 font-sans">
            Min.Qty : {product.minQuantity || 1}
          </div>
        </div>
      </div>
    </Link>
  );
}

/**
 * Single Category Horizontal Carousel Section
 * Visible frame: Exactly 5.5 cards on desktop!
 * (~3.3 on tablet, ~2.25 on mobile)
 * Remaining cards are horizontally scrollable with smooth touch and navigation arrow buttons.
 * Eyebrow styled with signature #F2E100 badge and tight whitespace.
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
    <section className="py-3.5 sm:py-5 lg:py-6 border-b border-neutral-100 last:border-b-0 w-full max-w-full overflow-hidden">
      <div className="mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8">
        {/* Category Header: Eyebrow in #F2E100, bold Title, Subtitle, See all link */}
        <div className="flex items-end justify-between mb-2.5 sm:mb-3.5">
          <div className="min-w-0 flex-1 pr-3">
            {/* Eyebrow subhead text in brand #F2E100 without yellow background */}
            <span
              className="text-[11px] sm:text-xs font-extrabold tracking-wider uppercase block mb-1 font-sans"
              style={{ color: '#F2E100' }}
            >
              {category.eyebrow}
            </span>
            <h2 className="text-xl sm:text-2xl lg:text-[28px] font-bold text-neutral-900 tracking-tight font-sans">
              {category.name}
            </h2>
            {category.description && (
              <p className="text-xs sm:text-sm text-neutral-500 mt-1 max-w-2xl font-sans leading-relaxed">
                {category.description}
              </p>
            )}
          </div>

          {/* Right-aligned "See all →" link */}
          <Link
            href={`/products?category=${category.slug}`}
            className="group inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-neutral-800 hover:text-black transition-colors whitespace-nowrap pb-1 flex-shrink-0 font-sans"
          >
            <span>See all</span>
            <span
              className="text-sm font-bold transition-transform group-hover:translate-x-1"
              style={{ color: '#F2E100' }}
            >
              →
            </span>
          </Link>
        </div>

        {/* Carousel Container: In desktop frame, exactly 5.5 cards visible */}
        <div className="relative group/carousel">
          {/* Floating Left Arrow (Desktop & Tablet) */}
          {canScrollLeft && (
            <button
              onClick={() => scroll('left')}
              aria-label="Scroll left"
              className="hidden md:flex absolute -left-3 sm:-left-5 top-[38%] -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white shadow-[0_4px_16px_rgba(0,0,0,0.12)] border border-neutral-200/90 items-center justify-center text-neutral-800 hover:bg-neutral-50 hover:scale-105 active:scale-95 transition-all"
            >
              <ChevronLeft className="w-5 h-5 stroke-[2.2]" />
            </button>
          )}

          {/* Horizontally scrollable row with touch swipe and snap */}
          <div
            ref={scrollRef}
            className="flex items-stretch gap-2.5 sm:gap-4 overflow-x-auto scroll-smooth pb-2 pt-0.5 px-0.5 snap-x snap-mandatory"
            style={{
              scrollbarWidth: 'none',
              msOverflowStyle: 'none',
              WebkitOverflowScrolling: 'touch',
            }}
          >
            {category.products.map((product, idx) => (
              <div
                key={product.id || `${category.id}-${idx}`}
                className="flex-none snap-start w-[calc((100%-20px)/2.25)] sm:w-[calc((100%-36px)/3.3)] lg:w-[calc((100%-80px)/5.5)]"
              >
                <ProductRowCard product={product} />
              </div>
            ))}
          </div>

          {/* Floating Right Arrow (Desktop & Tablet) */}
          {canScrollRight && (
            <button
              onClick={() => scroll('right')}
              aria-label="Scroll right"
              className="hidden md:flex absolute -right-3 sm:-right-5 top-[38%] -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white shadow-[0_4px_16px_rgba(0,0,0,0.12)] border border-neutral-200/90 items-center justify-center text-neutral-800 hover:bg-neutral-50 hover:scale-105 active:scale-95 transition-all"
            >
              <ChevronRight className="w-5 h-5 stroke-[2.2]" />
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
        const backendDisplayProds: DisplayProduct[] = matchingBackendProds.map((p) => ({
          id: p.id,
          name: p.name,
          slug: p.slug,
          price: p.basePrice || 100,
          minQuantity: p.minQuantity || 1,
          badge: p.isFeatured ? 'Bestseller' : undefined,
          image:
            p.images && p.images.length > 0
              ? p.images[0].url
              : (p as any).image || '/images/home/prod-cards.jpg',
        }));

        const eyebrow = CATEGORY_EYEBROWS[cat.slug] || cat.name.toUpperCase();
        const description =
          CATEGORY_SUBTITLES[cat.slug] ||
          cat.description ||
          `Explore our premium selection of custom ${cat.name.toLowerCase()}.`;

        return {
          id: cat.id,
          name: cat.name,
          slug: cat.slug,
          eyebrow,
          description,
          products: backendDisplayProds,
        };
      })
      .filter((sec) => sec.products.length > 0);

    return sections;
  }, [allCategories, allProducts, settings.homeVisibleCategorySlugs]);

  if (isLoading) {
    return (
      <div className="py-6 bg-white">
        <div className="mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8 animate-pulse space-y-8">
          {[1, 2].map((s) => (
            <div key={s} className="space-y-3">
              <div className="h-4 w-28 bg-[#F2E100]/40 rounded" />
              <div className="h-6 w-64 bg-neutral-200 rounded" />
              <div className="flex gap-3 overflow-hidden pt-1">
                {[1, 2, 3, 4, 5].map((c) => (
                  <div
                    key={c}
                    className="flex-none w-[calc((100%-80px)/5.5)] aspect-[3/4] bg-neutral-100 rounded-xl border border-neutral-200"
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
