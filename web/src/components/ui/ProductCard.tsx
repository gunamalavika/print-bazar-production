'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Heart, ArrowRight, Package } from 'lucide-react';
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
  badge?: {
    name: string;
    backgroundColor: string;
    textColor: string;
    isActive?: boolean;
  } | null;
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
  return resolveImageUrl(trimmed);
};

export function ProductCard({
  id,
  name,
  price,
  originalPrice,
  discountPercent,
  minQuantity,
  href,
  image,
  tag,
  badge,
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

  const topRightBadge =
    computedDiscountPct > 0
      ? `${computedDiscountPct}% OFF`
      : tag?.trim()
      ? tag.trim()
      : '';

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
      {/* Top-Left Wishlist Heart Icon */}
      <button
        type="button"
        onClick={handleWishlistClick}
        aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
        className="absolute top-2.5 left-2.5 z-10 h-8 w-8 rounded-full bg-white/90 backdrop-blur-xs hover:bg-white border border-neutral-200/70 shadow-2xs flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
      >
        <Heart
          className={`h-[17px] w-[17px] transition-colors ${
            wishlisted
              ? 'fill-rose-500 text-rose-500 stroke-[2]'
              : 'text-neutral-600 hover:text-black stroke-[1.8]'
          }`}
        />
      </button>

      {/* Top-Right Reusable Product Badge or Theme Badge */}
      {badge && badge.isActive !== false ? (
        <span
          style={{ backgroundColor: badge.backgroundColor, color: badge.textColor }}
          className="absolute top-2.5 right-2.5 z-10 text-[11px] font-semibold px-2.5 py-1 rounded-full max-w-[130px] truncate pointer-events-none"
        >
          {badge.name}
        </span>
      ) : topRightBadge ? (
        <span className="absolute top-2.5 right-2.5 z-10 bg-[#F4C41C] text-black text-[10px] sm:text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-black/15 shadow-2xs tracking-tight font-sans uppercase">
          {topRightBadge}
        </span>
      ) : null}

      {/* Edge-to-Edge Product Image Container */}
      <div className="w-full h-40 sm:h-44 lg:h-48 flex items-center justify-center overflow-hidden shrink-0">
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

      {/* Minimal Product Details: Name + Highlighted Price + Arrow Icon */}
      <div className="p-3.5 sm:p-4 flex flex-col flex-1 justify-between gap-3">
        <h3 className="text-left font-bold text-neutral-950 text-[13px] sm:text-[15px] leading-snug line-clamp-2 group-hover:text-black font-sans">
          {name}
        </h3>

        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="text-[11px] sm:text-xs font-medium text-neutral-600 font-sans">
                From
              </span>
              <span className="font-bold text-neutral-950 text-[15px] sm:text-[17px] font-sans whitespace-nowrap leading-none">
                ₹{formatPrice(sellingNum)}
              </span>
              {hasGenuineDiscount && (
                <span className="text-[11px] text-neutral-400 line-through font-normal font-sans whitespace-nowrap">
                  ₹{formatPrice(originalNum)}
                </span>
              )}
            </div>

            {perUnitNum > 0 && (
              <p className="text-left text-[11px] text-neutral-500 font-medium leading-tight truncate font-sans">
                ₹{formatPrice(perUnitNum)} each / {effectiveQty.toLocaleString('en-IN')}{' '}
                {effectiveQty === 1 ? 'unit' : 'units'}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleAddToCartClick}
            aria-label={actionText}
            title={actionText}
            className="h-7 w-7 sm:h-8 sm:w-8 rounded-[5px] bg-[#F4C41C] hover:bg-[#E0B212] text-black border border-black/10 flex items-center justify-center shrink-0 transition-all active:scale-95 cursor-pointer shadow-2xs"
          >
            <ArrowRight className="w-3.5 h-3.5 stroke-[2.2]" />
          </button>
        </div>
      </div>
    </Link>
  );
}
