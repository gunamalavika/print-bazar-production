'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Search,
  SlidersHorizontal,
  X,
  ArrowRight,
  Check,
  Loader2,
} from 'lucide-react';
import {
  api,
  DynamicProduct,
  ProductCategoryItem,
  resolveImageUrl,
} from '@/lib/api';

const SORT_OPTIONS = [
  { id: 'featured', label: 'Featured' },
  { id: 'price-asc', label: 'Price: Low to High' },
  { id: 'price-desc', label: 'Price: High to Low' },
  { id: 'sla', label: 'Fastest Delivery' },
];

export function HomeSearchFilterBar() {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [selectedSort, setSelectedSort] = useState('featured');

  const [products, setProducts] = useState<DynamicProduct[]>([]);
  const [categories, setCategories] = useState<ProductCategoryItem[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);

  // Lazy-load backend products & categories on first interaction so initial paint stays instant
  const ensureDataLoaded = () => {
    if (hasLoaded || isLoadingData) return;
    setIsLoadingData(true);
    Promise.all([
      api.getProducts().catch(() => []),
      api.getCategories().catch(() => []),
    ])
      .then(([prodsRes, catsRes]) => {
        const prodList = Array.isArray(prodsRes)
          ? prodsRes
          : (prodsRes as any)?.products || (prodsRes as any)?.data || [];
        const catList = Array.isArray(catsRes)
          ? catsRes.filter((c: ProductCategoryItem) => c.isActive !== false)
          : [];
        setProducts(prodList);
        setCategories(catList);
        setHasLoaded(true);
      })
      .finally(() => {
        setIsLoadingData(false);
      });
  };

  // Close dropdowns on outside click or Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsSearchFocused(false);
        setIsFilterOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsSearchFocused(false);
        setIsFilterOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const matchedProducts = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return [];
    return products
      .filter((p) => {
        return (
          p.name?.toLowerCase().includes(trimmed) ||
          p.description?.toLowerCase().includes(trimmed) ||
          p.sku?.toLowerCase().includes(trimmed) ||
          p.category?.name?.toLowerCase().includes(trimmed)
        );
      })
      .slice(0, 6);
  }, [products, query]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSearchFocused(false);
    setIsFilterOpen(false);
    const trimmed = query.trim();
    if (trimmed) {
      router.push(`/products?search=${encodeURIComponent(trimmed)}`);
    } else {
      router.push('/products');
    }
  };

  const handleCategorySelect = (categorySlugOrId: string) => {
    setIsFilterOpen(false);
    const params = new URLSearchParams();
    if (categorySlugOrId && categorySlugOrId !== 'ALL') {
      params.set('category', categorySlugOrId);
    }
    if (query.trim()) {
      params.set('search', query.trim());
    }
    if (selectedSort && selectedSort !== 'featured') {
      params.set('sort', selectedSort);
    }
    const qs = params.toString();
    router.push(qs ? `/products?${qs}` : '/products');
  };

  const showSearchDropdown = isSearchFocused && query.trim().length > 0;

  return (
    <div ref={containerRef} className="relative w-full max-w-full">
      <form
        onSubmit={handleSearchSubmit}
        className="flex items-center gap-2 sm:gap-3 w-full"
        role="search"
      >
        {/* Full-Width Rounded Search Input */}
        <div className="relative flex-1 min-w-0">
          <Search
            className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 sm:w-[18px] sm:h-[18px] text-neutral-500 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onFocus={() => {
              ensureDataLoaded();
              setIsSearchFocused(true);
              setIsFilterOpen(false);
            }}
            onChange={(e) => {
              ensureDataLoaded();
              setQuery(e.target.value);
              setIsSearchFocused(true);
            }}
            placeholder="Search for products..."
            aria-label="Search for products"
            className="w-full h-11 sm:h-12 pl-11 pr-10 bg-white text-sm text-neutral-900 placeholder:text-neutral-400 rounded-full border border-neutral-200/90 shadow-[0_2px_8px_rgba(0,0,0,0.03)] focus:outline-none focus:border-neutral-400 transition-colors font-sans"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-3.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full hover:bg-neutral-100 flex items-center justify-center text-neutral-400 hover:text-neutral-700 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Separate Circular Yellow Filter Button */}
        <button
          type="button"
          onClick={() => {
            ensureDataLoaded();
            setIsFilterOpen((prev) => !prev);
            setIsSearchFocused(false);
          }}
          aria-label="Filter products by category"
          aria-expanded={isFilterOpen}
          className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#F4C41C] hover:bg-[#E0B212] text-neutral-950 flex items-center justify-center shrink-0 border border-black/10 shadow-[0_2px_8px_rgba(0,0,0,0.06)] transition-transform active:scale-95 cursor-pointer"
          title="Filter products"
        >
          <SlidersHorizontal className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.2]" />
        </button>
      </form>

      {/* Live Search Results Dropdown */}
      {showSearchDropdown && (
        <div className="absolute left-0 right-0 top-full mt-2 bg-white rounded-2xl border border-neutral-200 shadow-xl z-40 overflow-hidden">
          {isLoadingData && !hasLoaded ? (
            <div className="p-4 flex items-center justify-center gap-2 text-xs text-neutral-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Searching products...</span>
            </div>
          ) : matchedProducts.length > 0 ? (
            <div className="divide-y divide-neutral-100">
              {matchedProducts.map((prod) => {
                const imgUrl =
                  prod.images?.find((img) => img.isPrimary)?.url ||
                  prod.images?.[0]?.url;
                const resolvedImgUrl = resolveImageUrl(imgUrl);
                return (
                  <Link
                    key={prod.id}
                    href={`/products/${prod.slug}`}
                    onClick={() => setIsSearchFocused(false)}
                    className="flex items-center gap-3 px-4 py-2.5 hover:bg-neutral-50 transition-colors"
                  >
                    <div className="w-10 h-10 rounded-lg bg-neutral-100 overflow-hidden shrink-0 flex items-center justify-center">
                      {resolvedImgUrl ? (
                        <img
                          src={resolvedImgUrl}
                          alt={prod.name}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <Search className="w-4 h-4 text-neutral-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs sm:text-sm font-semibold text-neutral-900 truncate">
                        {prod.name}
                      </p>
                      <p className="text-[11px] text-neutral-500 truncate">
                        {prod.category?.name || 'Commercial Print'}
                        {prod.basePrice ? ` • From ₹${Number(prod.basePrice).toLocaleString('en-IN')}` : ''}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-neutral-400 shrink-0" />
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={handleSearchSubmit}
                className="w-full px-4 py-2.5 text-xs font-bold text-neutral-900 bg-neutral-50 hover:bg-[#F4C41C]/20 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>View all results for &ldquo;{query.trim()}&rdquo;</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="p-4 text-center space-y-2">
              <p className="text-xs text-neutral-500">
                No products found matching &ldquo;{query.trim()}&rdquo;.
              </p>
              <Link
                href="/products"
                onClick={() => setIsSearchFocused(false)}
                className="inline-flex items-center gap-1 text-xs font-bold text-neutral-900 underline"
              >
                Browse all products
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Filter Popover (Dynamic Categories & Sort) */}
      {isFilterOpen && (
        <div className="absolute right-0 top-full mt-2 w-full sm:w-[360px] bg-white rounded-2xl border border-neutral-200 shadow-xl z-40 p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-neutral-800">
              Filter by Category
            </span>
            <button
              type="button"
              onClick={() => setIsFilterOpen(false)}
              aria-label="Close filter"
              className="p-1 rounded-full hover:bg-neutral-100 text-neutral-400 hover:text-neutral-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Sort Selection */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-neutral-500 block">
              Sort By
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {SORT_OPTIONS.map((opt) => {
                const active = selectedSort === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedSort(opt.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border text-left flex items-center justify-between transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#F4C41C]/25 border-neutral-900 text-neutral-950'
                        : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:bg-neutral-100'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {active && <Check className="w-3 h-3 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dynamic Categories List */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-neutral-500 block">
              Categories
            </span>
            {isLoadingData && !hasLoaded ? (
              <div className="py-4 flex items-center justify-center text-xs text-neutral-500 gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Loading categories...</span>
              </div>
            ) : (
              <div className="max-h-56 overflow-y-auto space-y-1 pr-1">
                <button
                  type="button"
                  onClick={() => handleCategorySelect('ALL')}
                  className="w-full px-3 py-2 rounded-lg text-xs font-semibold text-left text-neutral-900 hover:bg-[#F4C41C]/20 flex items-center justify-between transition-colors cursor-pointer"
                >
                  <span>All Products</span>
                  <ArrowRight className="w-3.5 h-3.5 text-neutral-400" />
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategorySelect(cat.slug || cat.id)}
                    className="w-full px-3 py-2 rounded-lg text-xs font-medium text-left text-neutral-800 hover:bg-neutral-100 flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="truncate">{cat.name}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
