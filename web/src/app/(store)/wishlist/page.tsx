'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Heart,
  ShoppingCart,
  ArrowLeft,
  Trash2,
  ArrowRight,
  Sparkles,
  ShoppingBag,
  ExternalLink,
  AlertCircle,
  X,
} from 'lucide-react';
import { api, DynamicProduct, resolveImageUrl } from '@/lib/api';
import { useWishlist } from '@/lib/wishlist';

const PRODUCT_FALLBACK_IMAGES: Record<string, string> = {
  'luxury-rollup-standee': '/images/home/prod-banners.jpg',
  'custom-rigid-box': '/images/home/prod-boxes.jpg',
  'premium-visiting-cards': '/images/home/prod-cards.jpg',
  'visiting-card-pro': '/images/home/prod-cards.jpg',
  't-shirt': '/images/home/prod-tshirts.jpg',
  'seed-premium-business-cards': '/images/home/prod-cards.jpg',
};

const PRODUCT_ALIASES: Record<string, string> = {
  'business-cards': 'seed-premium-business-cards',
  'premium-visiting-cards': 'seed-premium-business-cards',
  'visiting-cards': 'seed-premium-business-cards',
  'visiting-card-pro': 'seed-premium-business-cards',
  'roll-up-luxury-standee': 'luxury-rollup-standee',
  'luxury-standee': 'luxury-rollup-standee',
  'standee': 'luxury-rollup-standee',
  'rigid-box': 'custom-rigid-box',
  'rigid-boxes': 'custom-rigid-box',
  'custom-packaging': 'custom-rigid-box',
  'custom-luxury-rigid-box': 'custom-rigid-box',
};

const POPULAR_CATEGORIES = [
  { name: 'Visiting Cards', href: '/products?category=visiting-cards' },
  { name: 'Roll-Up Standees', href: '/products?category=signs-banners' },
  { name: 'Rigid Boxes', href: '/products/custom-rigid-box' },
  { name: 'Corporate Apparel', href: '/products?category=corporate-apparel' },
  { name: 'Marketing Flyers', href: '/products?category=marketing-materials' },
  { name: 'Labels & Stickers', href: '/products?category=labels-stickers' },
];

interface WishlistCardItem {
  wishlistKey: string;
  id: string;
  slug: string;
  name: string;
  description: string;
  price: number;
  originalPrice?: number;
  href: string;
  image: string;
  fallbackImage: string;
  tag?: string;
  sku?: string;
  categoryName?: string;
  minQuantity?: number;
}

export default function WishlistPage() {
  const { wishlist, wishlistCount, removeFromWishlist, clearWishlist } = useWishlist();
  const [products, setProducts] = useState<DynamicProduct[]>([]);
  const [extraProducts, setExtraProducts] = useState<Record<string, DynamicProduct>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Auto-dismiss notification toast
  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  // 1. Fetch published catalogue & missing individual wishlisted items
  useEffect(() => {
    let isMounted = true;

    async function loadCatalogueAndExtras() {
      setIsLoading(true);
      try {
        const prods = await api.getProducts().catch(() => []);
        if (!isMounted) return;

        const list: DynamicProduct[] = Array.isArray(prods)
          ? prods
          : (prods as any)?.products || (prods as any)?.data || [];
        setProducts(list);

        // Identify keys present in wishlist but not in the standard product list
        const missingKeys = wishlist.filter((key) => {
          const norm = (key || '').trim().toLowerCase();
          const inList = list.some(
            (p) =>
              (p.id || '').toLowerCase() === norm ||
              (p.slug || '').toLowerCase() === norm ||
              (PRODUCT_ALIASES[norm] && (p.slug || '').toLowerCase() === PRODUCT_ALIASES[norm])
          );
          return !inList;
        });

        if (missingKeys.length > 0) {
          const extraMap: Record<string, DynamicProduct> = {};
          await Promise.all(
            missingKeys.map(async (key) => {
              const targetSlug = PRODUCT_ALIASES[key.toLowerCase()] || key;
              try {
                const prod = await api.getProductBySlug(targetSlug);
                if (prod) {
                  extraMap[key] = prod;
                  extraMap[key.toLowerCase()] = prod;
                }
              } catch {
                // Synthetic fallback will handle unmatched keys
              }
            })
          );
          if (isMounted) {
            setExtraProducts((prev) => ({ ...prev, ...extraMap }));
          }
        }
      } catch (err) {
        console.error('Failed to load products for wishlist:', err);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadCatalogueAndExtras();

    return () => {
      isMounted = false;
    };
  }, [wishlist.join(',')]);

  // 2. Resolve all wishlisted items into structured display cards
  const wishlistedItems = useMemo<WishlistCardItem[]>(() => {
    if (!wishlist || wishlist.length === 0) return [];

    const items: WishlistCardItem[] = [];
    const seenIdentifiers = new Set<string>();

    for (const key of wishlist) {
      const norm = (key || '').trim().toLowerCase();
      if (!norm) continue;

      // Match against dynamic database products or resolved extras
      const matchedDynamic =
        products.find((p) => {
          const pId = (p.id || '').toLowerCase();
          const pSlug = (p.slug || '').toLowerCase();
          const pSku = (p.sku || '').toLowerCase();
          if (pId === norm || pSlug === norm || pSku === norm) return true;
          if (PRODUCT_ALIASES[norm] && pSlug === PRODUCT_ALIASES[norm]) return true;
          return false;
        }) ||
        extraProducts[norm] ||
        extraProducts[key];

      if (matchedDynamic) {
        const uniqueKey = matchedDynamic.id || matchedDynamic.slug;
        if (seenIdentifiers.has(uniqueKey)) continue;
        seenIdentifiers.add(uniqueKey);

        const primaryImage =
          matchedDynamic.images?.find((img) => img.isPrimary) ||
          matchedDynamic.images?.[0];
        const fallbackImg =
          PRODUCT_FALLBACK_IMAGES[matchedDynamic.slug] || '/images/home/prod-cards.jpg';
        const imageUrl = primaryImage?.url ? resolveImageUrl(primaryImage.url) : fallbackImg;
        const price = Number(matchedDynamic.basePrice) || 0;

        items.push({
          wishlistKey: key,
          id: matchedDynamic.id,
          slug: matchedDynamic.slug,
          name: matchedDynamic.name,
          description:
            matchedDynamic.description || 'High-definition industrial printing specifications.',
          price,
          originalPrice: price > 0 ? Math.round(price * 1.35) : undefined,
          href: `/products/${matchedDynamic.slug}`,
          image: imageUrl,
          fallbackImage: fallbackImg,
          sku: matchedDynamic.sku || 'PRD-PRINT',
          categoryName: matchedDynamic.category?.name || 'Commercial Print',
          tag: matchedDynamic.tags?.[0] || 'Popular',
          minQuantity: matchedDynamic.minQuantity || 1,
        });
      } else {
        // Resilient Synthetic Fallback ensures saved items are NEVER invisible
        if (seenIdentifiers.has(norm)) continue;
        seenIdentifiers.add(norm);

        const cleanTitle = norm
          .replace(/-/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase());
        const fallbackImg = PRODUCT_FALLBACK_IMAGES[norm] || '/images/home/prod-cards.jpg';
        const targetSlug = PRODUCT_ALIASES[norm] || norm;

        items.push({
          wishlistKey: key,
          id: key,
          slug: targetSlug,
          name: cleanTitle,
          description: 'High-definition industrial printing specifications.',
          price: 150,
          originalPrice: 200,
          href: `/products/${targetSlug}`,
          image: fallbackImg,
          fallbackImage: '/images/home/prod-cards.jpg',
          sku: 'PRD-PRINT',
          categoryName: 'Commercial Print',
          tag: 'Saved',
          minQuantity: 1,
        });
      }
    }

    return items;
  }, [wishlist, products, extraProducts]);

  const handleRemove = (item: WishlistCardItem) => {
    removeFromWishlist(item.wishlistKey, item.slug);
    if (item.id && item.id !== item.wishlistKey) {
      removeFromWishlist(item.id, item.slug);
    }
    setToastMessage(`"${item.name}" removed from wishlist`);
  };

  const handleConfirmClear = () => {
    clearWishlist();
    setShowClearConfirm(false);
    setToastMessage('Wishlist cleared');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-5 sm:py-8 px-4 sm:px-6 lg:px-8 pb-24 md:pb-12">
      <div className="max-w-7xl mx-auto">
        {/* Floating Toast Notification */}
        {toastMessage && (
          <div className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xl border border-slate-700 flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
            <Heart className="w-4 h-4 text-rose-400 fill-rose-400" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Clear Confirmation Modal */}
        {showClearConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full p-5 space-y-4 animate-in zoom-in-95 duration-150">
              <div className="flex items-start justify-between">
                <div className="w-10 h-10 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
                  <Trash2 className="w-5 h-5" />
                </div>
                <button
                  onClick={() => setShowClearConfirm(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">Clear your wishlist?</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Are you sure you want to remove all {wishlistCount} saved items from your wishlist? This action cannot be undone.
                </p>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowClearConfirm(false)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmClear}
                  className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-xs transition-colors cursor-pointer"
                >
                  Yes, Clear All
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 1. Header Breadcrumbs & Action Bar */}
        <div className="mb-6 space-y-3">
          <nav className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Link href="/" className="hover:text-black transition-colors">
              Home
            </Link>
            <span className="text-slate-400">/</span>
            <Link href="/products" className="hover:text-black transition-colors">
              Products
            </Link>
            <span className="text-slate-400">/</span>
            <span className="text-slate-900 font-semibold">Wishlist</span>
          </nav>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-2xs">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#FFED00] flex items-center justify-center border border-black/10 shadow-xs shrink-0">
                <Heart className="h-5 w-5 text-black fill-black" />
              </div>
              <div>
                <span className="text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-slate-500 block font-mono">
                  SAVED ITEMS
                </span>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg sm:text-2xl font-black text-slate-950 tracking-tight">
                    My Wishlist
                  </h1>
                  <span className="text-xs font-bold font-mono px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                    {wishlistCount} {wishlistCount === 1 ? 'item' : 'items'}
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex items-center gap-2 flex-wrap">
              {wishlistCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowClearConfirm(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100/80 border border-rose-200 rounded-lg transition-colors cursor-pointer active:scale-95"
                  title="Clear all saved wishlist items"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear All</span>
                </button>
              )}
              <Link
                href="/products"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:text-black bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Continue Shopping</span>
              </Link>
              <Link
                href="/cart"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-black bg-[#FFED00] hover:bg-[#F2E100] border border-black/10 rounded-lg shadow-xs transition-colors"
              >
                <ShoppingCart className="h-3.5 w-3.5" />
                <span>View Cart</span>
              </Link>
            </div>
          </div>
        </div>

        {/* 2. Content Area: Skeleton Loading / Empty State / Responsive Cards Grid */}
        {isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4.5">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="bg-white rounded-xl sm:rounded-2xl border border-slate-200 p-3 sm:p-4 space-y-3 animate-pulse"
              >
                <div className="bg-slate-100 rounded-xl aspect-square w-full" />
                <div className="space-y-2 pt-1">
                  <div className="bg-slate-100 h-3 rounded w-1/3" />
                  <div className="bg-slate-100 h-4 rounded w-4/5" />
                  <div className="bg-slate-100 h-4 rounded w-1/2" />
                </div>
                <div className="bg-slate-100 h-9 rounded-lg w-full pt-2" />
              </div>
            ))}
          </div>
        ) : wishlistedItems.length === 0 ? (
          /* Empty State */
          <div className="bg-white rounded-2xl border border-slate-200/90 p-8 sm:p-12 text-center max-w-xl mx-auto shadow-2xs my-6 sm:my-10 space-y-6">
            <div className="w-16 h-16 mx-auto rounded-full bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-600 shadow-2xs">
              <Heart className="h-8 w-8 stroke-[1.8] text-amber-500 fill-amber-100" />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-lg sm:text-xl font-black text-slate-950">
                Your wishlist is empty
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
                Save items you want to print later by clicking the heart icon on any product in our catalog.
              </p>
            </div>

            <div>
              <Link
                href="/products"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FFED00] hover:bg-[#F2E100] text-black font-bold text-xs sm:text-sm rounded-xl border border-black/10 shadow-xs transition-transform active:scale-95 cursor-pointer"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>Explore Products Catalogue</span>
                <ArrowRight className="h-4 w-4 ml-0.5" />
              </Link>
            </div>

            {/* Quick Category Discover Pills */}
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block font-mono">
                POPULAR CATEGORIES
              </span>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {POPULAR_CATEGORIES.map((cat) => (
                  <Link
                    key={cat.href}
                    href={cat.href}
                    className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-black text-xs font-semibold rounded-lg border border-slate-200 transition-colors"
                  >
                    {cat.name}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* Wishlist Cards Grid: 2 cols on mobile, 3 on tablet, 4 on desktop */
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4.5">
            {wishlistedItems.map((item) => (
              <div
                key={item.wishlistKey}
                className="group relative flex flex-col h-full bg-white rounded-xl sm:rounded-2xl border border-slate-200/90 hover:border-slate-300 hover:shadow-md transition-all duration-200 overflow-hidden"
              >
                {/* 1. Square Image Container */}
                <div className="relative w-full aspect-square bg-[#F8FAFC] overflow-hidden">
                  {/* Category / Promo Tag */}
                  {item.tag && (
                    <div className="absolute top-2 left-2 z-10 pointer-events-none">
                      <span className="inline-block bg-[#F97316] text-white text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full shadow-xs tracking-tight uppercase font-mono">
                        {item.tag}
                      </span>
                    </div>
                  )}

                  {/* Top-Right Heart Button to Quick-Remove */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleRemove(item);
                    }}
                    aria-label={`Remove ${item.name} from wishlist`}
                    title="Remove from wishlist"
                    className="absolute top-2 right-2 z-10 h-7 w-7 sm:h-8 sm:w-8 rounded-full bg-white/90 backdrop-blur-xs hover:bg-white text-rose-500 flex items-center justify-center border border-slate-200 shadow-2xs transition-transform active:scale-90 cursor-pointer"
                  >
                    <Heart className="h-3.5 w-3.5 sm:h-4 sm:w-4 fill-rose-500 text-rose-500 stroke-[2]" />
                  </button>

                  <Link href={item.href} className="block w-full h-full">
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                      loading="lazy"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = item.fallbackImage;
                      }}
                    />
                  </Link>
                </div>

                {/* 2. Structured Product Details */}
                <div className="p-3 sm:p-4 flex flex-col flex-1 justify-between bg-white space-y-2.5">
                  <div className="space-y-1">
                    {/* Category Eyebrow */}
                    <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-wider block font-mono truncate">
                      {item.categoryName}
                    </span>

                    {/* Product Title */}
                    <Link href={item.href} className="block group-hover:text-black">
                      <h3 className="font-bold text-slate-900 text-xs sm:text-[14px] leading-snug line-clamp-2 min-h-[2rem] sm:min-h-[2.4rem]">
                        {item.name}
                      </h3>
                    </Link>

                    {/* Price Line */}
                    <div className="pt-0.5 flex items-baseline gap-1.5 flex-wrap">
                      <span className="text-[11px] text-slate-500 font-medium">from</span>
                      <span className="font-black text-slate-950 text-xs sm:text-[15px] font-mono">
                        ₹{item.price > 0 ? item.price.toLocaleString('en-IN') : '0'}
                      </span>
                      {item.originalPrice && (
                        <span className="text-[10px] sm:text-[11px] text-slate-400 line-through font-mono">
                          ₹{item.originalPrice.toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 3. Actions: Configure / Order & Direct Remove */}
                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    <Link
                      href={item.href}
                      className="w-full h-9 sm:h-10 bg-[#FFED00] hover:bg-[#F2E100] text-black font-bold text-xs rounded-xl border border-black/10 shadow-2xs flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      <span>Configure & Order</span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => handleRemove(item)}
                      className="w-full py-1 text-[11px] font-semibold text-slate-400 hover:text-rose-600 flex items-center justify-center gap-1 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Remove</span>
                    </button>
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
