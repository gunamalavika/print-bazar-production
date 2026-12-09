'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Heart, ShoppingCart, Package } from 'lucide-react';
import { useWishlist } from '@/lib/wishlist';
import { resolveImageUrl } from '@/lib/api';

export interface ProductCardProps {
  id: string;
  name: string;
  subtitle?: string;
  description?: string;
  price: string | number;
  originalPrice?: string | number;
  discountPercent?: number;
  pricePrefix?: string;
  priceUnit?: string;
  minQuantity?: number;
  quantityStep?: number | null;
  maxQuantity?: number;
  href: string;
  image?: string | null;
  fallbackImage?: string;
  tag?: string;
  sku?: string;
  categoryName?: string;
  productionDays?: number | string;
  actionText?: string;
  className?: string;
  onAddToCart?: (id: string) => void;
  onOrderNow?: (id: string) => void;
}

const resolveProductCardImage = (url?: string | null): string | null => {
  if (!url || !url.trim()) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('/images/')) return trimmed;
  const resolved = resolveImageUrl(trimmed);
  return resolved || null;
};

export function ProductCard({
  id,
  name,
  subtitle,
  description,
  price,
  originalPrice,
  discountPercent,
  minQuantity,
  href,
  image,
  categoryName,
  actionText = 'Add to Cart',
  className = '',
  onAddToCart,
}: ProductCardProps) {
  const router = useRouter();
  const slug = href ? href.replace(/^\/products\//, '').split('?')[0] : undefined;
  const { isWishlisted, toggleWishlist } = useWishlist();
  const wishlisted = isWishlisted(id, slug);
  const [imgFailed, setImgFailed] = useState(false);

  const parseNumeric = (val?: string | number): number => {
    if (val === undefined || val === null) return 0;
    if (typeof val === 'number') return isNaN(val) ? 0 : val;
    const cleaned = val.replace(/[^0-9.]/g, '');
    const num = parseFloat(cleaned);
    return isNaN(num) ? 0 : num;
  };

  const formatPrice = (val?: string | number) => {
    const num = parseNumeric(val);
    if (!Number.isFinite(num)) return '0.00';
    return num.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  const sellingNum = parseNumeric(price);
  const originalNum = parseNumeric(originalPrice);
  const effectiveQty =
    typeof minQuantity === 'number' && Number.isFinite(minQuantity) && minQuantity >= 1
      ? Math.floor(minQuantity)
      : 1;
  const perUnitNum =
    sellingNum > 0 && effectiveQty > 0 && Number.isFinite(sellingNum / effectiveQty)
      ? Math.round((sellingNum / effectiveQty) * 100) / 100
      : 0;
  const hasGenuineDiscount = originalNum > sellingNum && sellingNum > 0;
  const computedDiscountPct = hasGenuineDiscount
    ? Math.round(((originalNum - sellingNum) / originalNum) * 100)
    : discountPercent && discountPercent > 0
    ? Math.round(discountPercent)
    : 0;

  const displaySubtitle =
    subtitle?.trim() || description?.trim() || categoryName?.trim() || '';

  const resolvedImg = resolveProductCardImage(image);

  const handleWishlistClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(id, slug);
  };

  const handleAddToCartClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onAddToCart) {
      onAddToCart(id);
    } else {
      router.push(href);
    }
  };

  return (
    <Link
      href={href}
      className={`group relative flex flex-col h-full bg-white rounded-2xl border border-neutral-200/75 shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:shadow-[0_6px_18px_rgba(0,0,0,0.07)] hover:border-neutral-300/80 transition-all duration-200 overflow-hidden touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4C41C] focus-visible:ring-offset-2 font-sans ${className}`}
    >
      {/* Top-Right Wishlist Heart Icon */}
      <button
        type="button"
        onClick={handleWishlistClick}
        aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
        className="absolute top-2.5 right-2.5 z-10 h-8 w-8 rounded-full bg-white/90 backdrop-blur-xs hover:bg-white border border-neutral-200/70 shadow-2xs flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
      >
        <Heart
          className={`h-[18px] w-[18px] transition-colors ${
            wishlisted
              ? 'fill-rose-500 text-rose-500 stroke-[2]'
              : 'text-neutral-600 hover:text-black stroke-[1.8]'
          }`}
        />
      </button>

      {/* Edge-to-Edge Product Image Container */}
      <div className="w-full h-40 sm:h-44 lg:h-48 bg-[#F7F7F7] flex items-center justify-center overflow-hidden shrink-0">
        {!imgFailed && resolvedImg ? (
          <img
            src={resolvedImg}
            alt={name}
            className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-105 motion-reduce:transform-none"
            loading="lazy"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <Package className="w-10 h-10 text-neutral-300" aria-hidden="true" />
        )}
      </div>

      {/* Product Details & Full-Width Add to Cart Button */}
      <div className="p-3 sm:p-3.5 flex flex-col flex-1 justify-between">
        <div>
          {/* Product Name */}
          <h3 className="text-left font-bold text-neutral-950 text-[13px] sm:text-[15px] leading-snug line-clamp-1 group-hover:text-black font-sans">
            {name}
          </h3>

          {/* Short Specification / Subtitle */}
          <p className="text-left text-[11px] sm:text-xs text-neutral-500 truncate min-h-[1rem] sm:min-h-[1.15rem] mt-0.5 font-sans">
            {displaySubtitle}
          </p>

          {/* Starting Price, Discount Badge & Calculated Per-Unit Price */}
          <div className="mt-1.5 space-y-0.5">
            <div className="flex items-center justify-between gap-2 min-h-[1.5rem]">
              <div className="flex items-baseline gap-1.5 min-w-0 flex-wrap">
                <span className="font-bold text-neutral-950 text-[14px] sm:text-[16px] font-sans whitespace-nowrap">
                  From ₹{formatPrice(sellingNum)}
                </span>
                {hasGenuineDiscount && (
                  <span className="text-[11px] sm:text-xs text-neutral-400 line-through font-normal font-sans whitespace-nowrap">
                    ₹{formatPrice(originalNum)}
                  </span>
                )}
              </div>

              {computedDiscountPct > 0 && (
                <span className="shrink-0 bg-[#F4C41C] text-neutral-950 text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full tracking-tight font-sans">
                  {computedDiscountPct}% OFF
                </span>
              )}
            </div>

            {perUnitNum > 0 && (
              <p className="text-left text-[11px] sm:text-xs text-neutral-500 font-medium leading-tight truncate font-sans">
                ₹{formatPrice(perUnitNum)} each / {effectiveQty.toLocaleString('en-IN')}{' '}
                {effectiveQty === 1 ? 'unit' : 'units'}
              </p>
            )}
          </div>
        </div>

        {/* Full-Width Pill Yellow Add to Cart Button */}
        <button
          type="button"
          onClick={handleAddToCartClick}
          className="mt-3 w-full h-9 sm:h-10 px-3 rounded-full bg-[#F4C41C] hover:bg-[#E0B212] text-black font-bold text-xs sm:text-[13px] flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer shadow-[0_1px_2px_rgba(0,0,0,0.05)] whitespace-nowrap"
        >
          <ShoppingCart className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-black stroke-[2.2] shrink-0" />
          <span>{actionText}</span>
        </button>
      </div>
    </Link>
  );
}
