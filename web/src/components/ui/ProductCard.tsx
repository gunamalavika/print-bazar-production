'use client';

import React from 'react';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { useWishlist } from '@/lib/wishlist';

export interface ProductCardProps {
  id: string;
  name: string;
  description?: string;
  price: string | number;
  originalPrice?: string | number;
  pricePrefix?: string;
  priceUnit?: string;
  minQuantity?: number;
  href: string;
  image: string;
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

export function ProductCard({
  id,
  name,
  description,
  price,
  originalPrice,
  pricePrefix = 'from',
  priceUnit,
  minQuantity = 1,
  href,
  image,
  fallbackImage = 'https://images.unsplash.com/photo-1589829085413-56de8ae18c73?w=800&auto=format&fit=crop&q=80',
  tag,
  className = '',
}: ProductCardProps) {
  const slug = href ? href.replace(/^\/products\//, '').split('?')[0] : undefined;
  const { isWishlisted, toggleWishlist } = useWishlist();
  const wishlisted = isWishlisted(id, slug);

  // Format price string if number
  const formatPrice = (val?: string | number) => {
    if (val === undefined || val === null) return '0';
    if (typeof val === 'number') return val.toLocaleString('en-IN');
    const cleaned = val.replace(/[^0-9.]/g, '');
    const num = parseFloat(cleaned);
    return isNaN(num) ? val : num.toLocaleString('en-IN');
  };

  const handleWishlistClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(id, slug);
  };

  return (
    <Link
      href={href}
      className={`group relative flex flex-col h-full bg-white rounded-xl sm:rounded-2xl border border-neutral-200/90 hover:border-neutral-300 hover:shadow-lg transition-all duration-200 overflow-hidden touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFED00] focus-visible:ring-offset-2 ${className}`}
    >
      {/* 1. Product Image Canvas with object-cover Edge-to-Edge Fill */}
      <div className="relative w-full aspect-square bg-[#F8F9FA] overflow-hidden">
        {/* Top-Left Badge: e.g. "Bestseller", "Popular" */}
        {tag && (
          <div className="absolute top-1.5 left-1.5 sm:top-2.5 sm:left-2.5 z-10 pointer-events-none">
            <span className="inline-block bg-[#F97316] text-white text-[9.5px] sm:text-[11px] font-semibold px-2 sm:px-2.5 py-0.5 rounded-full shadow-sm tracking-tight font-sans">
              {tag}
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

        {/* Product Image: object-cover */}
        <img
          src={image}
          alt={name}
          className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-105 motion-reduce:transform-none"
          loading="lazy"
          onError={(e) => {
            (e.target as HTMLImageElement).src = fallbackImage;
          }}
        />
      </div>

      {/* 2. Structured Product Details with Uniform Spacing & Typography */}
      <div className="p-2.5 sm:p-4 flex flex-col flex-1 justify-between bg-white">
        <div>
          {/* Product Title: Uniform 2-line clamp */}
          <h3 className="font-bold text-neutral-900 text-[12px] sm:text-[14px] leading-tight sm:leading-snug line-clamp-2 min-h-[2rem] sm:min-h-[2.4rem] group-hover:text-black font-sans">
            {name}
          </h3>

          {/* Price Line: Uniform 'from ₹{price}' */}
          <div className="mt-1.5 sm:mt-2 text-[10.5px] sm:text-xs text-neutral-600 font-sans">
            {pricePrefix}{' '}
            <span className="font-bold text-neutral-900 text-xs sm:text-[15px] font-sans">
              ₹{formatPrice(price)}
            </span>
            {priceUnit && (
              <span className="text-[10px] sm:text-[11px] text-neutral-400 ml-1 font-normal font-sans">
                {priceUnit}
              </span>
            )}
          </div>

          {/* Min Quantity Line */}
          <div className="text-[10px] sm:text-[11.5px] text-neutral-500 font-medium mt-0.5 font-sans">
            Min.Qty : {minQuantity}
          </div>
        </div>
      </div>
    </Link>
  );
}
