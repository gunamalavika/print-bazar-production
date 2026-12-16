'use client';

import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  LayoutGrid,
  CreditCard,
  Presentation,
  Package,
  FileText,
  Shirt,
  Tag,
  BookOpen,
  Zap,
  ShieldCheck,
  Headphones,
  Search,
  X,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  ArrowUpDown,
  Check,
  Filter,
  Printer,
  Sparkles,
  SlidersHorizontal,
} from 'lucide-react';
import { api, DynamicProduct, ProductCategoryItem, resolveImageUrl } from '@/lib/api';
import { resolveProductCardPricing } from '@/lib/product-pricing';
import { Button, Skeleton, EmptyState, ProductCard } from '@/components/ui';

// 4 columns x 4 rows = 16 items per page
const ITEMS_PER_PAGE = 16;

const PRODUCT_FALLBACK_IMAGES: Record<string, string> = {
  'luxury-rollup-standee': '/images/home/prod-banners.jpg',
  'custom-rigid-box': '/images/home/prod-boxes.jpg',
  'premium-visiting-cards': '/images/home/prod-cards.jpg',
  'visiting-card-pro': '/images/home/prod-cards.jpg',
  't-shirt': '/images/home/prod-tshirts.jpg',
};

function getCategoryIcon(slug: string): React.ComponentType<{ className?: string }> {
  const s = (slug || '').toLowerCase();
  if (s === 'all') return LayoutGrid;
  if (s.includes('card') || s.includes('business')) return CreditCard;
  if (s.includes('banner') || s.includes('sign') || s.includes('standee')) return Presentation;
  if (s.includes('box') || s.includes('packag')) return Package;
  if (s.includes('flyer') || s.includes('market') || s.includes('brochure')) return FileText;
  if (s.includes('apparel') || s.includes('shirt')) return Shirt;
  if (s.includes('sticker') || s.includes('label')) return Tag;
  if (s.includes('stationery') || s.includes('letter')) return BookOpen;
  return Package;
}

interface SidebarCatItem {
  id: string;
  slug: string;
  name: string;
  icon: React.ComponentType<{ className?: string }>;
}

function ProductsCatalogueContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const initialCatParam =
    searchParams.get('categoryId') || searchParams.get('category') || 'ALL';
  const initialSearchParam = searchParams.get('search') || '';
  const initialSortParam = searchParams.get('sort') || 'featured';

  const [products, setProducts] = useState<DynamicProduct[]>([]);
  const [categories, setCategories] = useState<ProductCategoryItem[]>([]);
  const [selectedCatId, setSelectedCatId] = useState<string>(initialCatParam);
  const [searchQuery, setSearchQuery] = useState(initialSearchParam);
  const [sortBy, setSortBy] = useState<string>(initialSortParam);
  const [isLoading, setIsLoading] = useState(true);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const catalogueTopRef = useRef<HTMLDivElement>(null);
  const sortDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(e.target as Node)) {
        setSortDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSortDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Reset to page 1 whenever filters, search, or sorting change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCatId, searchQuery, sortBy]);

  // Sync category param from URL on change
  useEffect(() => {
    const param = searchParams.get('categoryId') || searchParams.get('category');
    if (param) {
      setSelectedCatId(param);
    } else {
      setSelectedCatId('ALL');
    }
  }, [searchParams]);

  // Sync search param from URL on change
  useEffect(() => {
    const searchParam = searchParams.get('search');
    if (searchParam !== null) {
      setSearchQuery(searchParam);
    }
  }, [searchParams]);

  // Prevent background scroll when mobile filter drawer is open
  useEffect(() => {
    if (mobileFilterOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [mobileFilterOpen]);

  // Load products and categories from backend
  useEffect(() => {
    async function loadCatalogue() {
      setIsLoading(true);
      try {
        const [catsRes, prodsRes] = await Promise.all([
          api.getCategories().catch(() => []),
          api.getProducts().catch(() => []),
        ]);
        setCategories(Array.isArray(catsRes) ? catsRes : []);
        setProducts(Array.isArray(prodsRes) ? prodsRes : []);
      } catch (err) {
        console.error('Failed to load catalogue:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadCatalogue();
  }, []);

  // Build sidebar & filter categories dynamically from backend categories (preserving sortOrder)
  const sidebarCategories = useMemo<SidebarCatItem[]>(() => {
    const active = categories
      .filter((c) => c.isActive !== false && !c.parentId)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    const list = active.length > 0 ? active : categories.filter((c) => c.isActive !== false);
    return [
      { id: 'ALL', slug: 'ALL', name: 'All Products', icon: LayoutGrid },
      ...list.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        icon: getCategoryIcon(c.slug),
      })),
    ];
  }, [categories]);

  // Compute live counts for each backend category
  const getCategoryCount = (item: SidebarCatItem) => {
    if (item.id === 'ALL') return products.length;
    const childIds = categories
      .filter((c) => c.parentId === item.id)
      .map((c) => c.id.toLowerCase());
    return products.filter((p) => {
      const prodCatId = (p.categoryId || '').toLowerCase();
      const prodCatSlug = (p.category?.slug || '').toLowerCase();
      return (
        prodCatId === item.id.toLowerCase() ||
        prodCatSlug === item.slug.toLowerCase() ||
        childIds.includes(prodCatId)
      );
    }).length;
  };

  // Resolve currently active backend category (by slug or id)
  const activeCategory = useMemo(() => {
    if (selectedCatId === 'ALL') return null;
    const target = selectedCatId.toLowerCase();
    return (
      categories.find(
        (c) =>
          (c.slug || '').toLowerCase() === target ||
          (c.id || '').toLowerCase() === target
      ) || null
    );
  }, [selectedCatId, categories]);

  // Determine currently active category name
  const currentCategoryTitle = useMemo(() => {
    if (selectedCatId === 'ALL') return 'All Products';
    if (activeCategory) return activeCategory.name;
    return 'Products';
  }, [selectedCatId, activeCategory]);

  // Filter products by active category (including subcategories) and search query
  const filteredProducts = useMemo(() => {
    const childCatIds = activeCategory
      ? categories
          .filter((c) => c.parentId === activeCategory.id)
          .map((c) => c.id.toLowerCase())
      : [];

    return products.filter((prod) => {
      const prodCatId = (prod.categoryId || '').toLowerCase();
      const prodCatSlug = (prod.category?.slug || '').toLowerCase();

      let matchesCategory = false;
      if (selectedCatId === 'ALL') {
        matchesCategory = true;
      } else if (activeCategory) {
        const targetId = activeCategory.id.toLowerCase();
        const targetSlug = (activeCategory.slug || '').toLowerCase();
        matchesCategory =
          prodCatId === targetId ||
          prodCatSlug === targetSlug ||
          childCatIds.includes(prodCatId);
      } else {
        matchesCategory =
          prodCatId === selectedCatId.toLowerCase() ||
          prodCatSlug === selectedCatId.toLowerCase();
      }

      const query = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !query ||
        prod.name.toLowerCase().includes(query) ||
        (prod.description && prod.description.toLowerCase().includes(query)) ||
        prod.sku.toLowerCase().includes(query) ||
        (prod.tags && prod.tags.some((t) => t.toLowerCase().includes(query)));

      return matchesCategory && matchesSearch;
    });
  }, [products, categories, activeCategory, selectedCatId, searchQuery]);

  // Sort filtered products based on toolbar selection
  const sortedAndFilteredProducts = useMemo(() => {
    const list = [...filteredProducts];
    if (sortBy === 'featured') {
      list.sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0));
    } else if (sortBy === 'price-asc') {
      list.sort(
        (a, b) =>
          resolveProductCardPricing(a).sellingPrice -
          resolveProductCardPricing(b).sellingPrice,
      );
    } else if (sortBy === 'price-desc') {
      list.sort(
        (a, b) =>
          resolveProductCardPricing(b).sellingPrice -
          resolveProductCardPricing(a).sellingPrice,
      );
    } else if (sortBy === 'name-asc') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === 'name-desc') {
      list.sort((a, b) => b.name.localeCompare(a.name));
    } else if (sortBy === 'newest') {
      list.sort(
        (a, b) =>
          new Date((b as any).createdAt || 0).getTime() -
          new Date((a as any).createdAt || 0).getTime(),
      );
    }
    return list;
  }, [filteredProducts, sortBy]);

  // Compute pagination (4 columns x 4 rows = 16 items per page)
  const totalProducts = sortedAndFilteredProducts.length;
  const totalPages = Math.ceil(totalProducts / ITEMS_PER_PAGE);

  const paginatedProducts = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return sortedAndFilteredProducts.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [sortedAndFilteredProducts, currentPage]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages || newPage === currentPage) return;
    setCurrentPage(newPage);
    if (catalogueTopRef.current) {
      catalogueTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Handler for category selection
  const handleSelectCategory = (categoryId: string) => {
    setSelectedCatId(categoryId);
    setMobileFilterOpen(false);

    const params = new URLSearchParams(window.location.search);
    if (categoryId === 'ALL') {
      params.delete('category');
      params.delete('categoryId');
    } else {
      params.set('category', categoryId);
    }
    const newQuery = params.toString() ? `?${params.toString()}` : '';
    router.replace(`/products${newQuery}`, { scroll: false });
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] pb-24 w-full max-w-full overflow-x-clip font-sans">
      <div className="store-container pt-5 sm:pt-7">
        {/* 0. DYNAMIC BREADCRUMBS */}
        <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-xs text-neutral-500 mb-4">
          <Link href="/" className="hover:text-black transition-colors">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
          {activeCategory ? (
            <button
              type="button"
              onClick={() => handleSelectCategory('ALL')}
              className="hover:text-black transition-colors cursor-pointer"
            >
              All Products
            </button>
          ) : (
            <span className="font-semibold text-neutral-900">All Products</span>
          )}
          {activeCategory?.parentId && (() => {
            const parentCat = categories.find((c) => c.id === activeCategory.parentId);
            if (!parentCat) return null;
            return (
              <>
                <ChevronRight className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
                <button
                  type="button"
                  onClick={() => handleSelectCategory(parentCat.slug)}
                  className="hover:text-black transition-colors cursor-pointer"
                >
                  {parentCat.name}
                </button>
              </>
            );
          })()}
          {activeCategory && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
              <span className="font-semibold text-neutral-900">{activeCategory.name}</span>
            </>
          )}
        </nav>

        {/* 1. CATALOGUE / DEDICATED CATEGORY BANNER */}
        {activeCategory ? (
          activeCategory.banner?.isEnabled &&
          (activeCategory.banner.desktopImageUrl || activeCategory.banner.mobileImageUrl) ? (
            <div className="mb-4 sm:mb-7 overflow-hidden rounded-[14px] sm:rounded-2xl border border-neutral-200/80 bg-white shadow-xs">
              {activeCategory.banner.mobileImageUrl && (
                <img
                  src={resolveImageUrl(activeCategory.banner.mobileImageUrl)}
                  alt={activeCategory.name}
                  className="w-full h-auto max-h-[260px] object-cover block sm:hidden"
                />
              )}
              <img
                src={resolveImageUrl(
                  activeCategory.banner.desktopImageUrl || activeCategory.banner.mobileImageUrl
                )}
                alt={activeCategory.name}
                className={`w-full h-auto max-h-[240px] sm:max-h-[320px] lg:max-h-[360px] object-cover ${
                  activeCategory.banner.mobileImageUrl ? 'hidden sm:block' : 'block'
                }`}
              />
            </div>
          ) : null
        ) : (
          <div className="relative overflow-hidden rounded-[14px] sm:rounded-2xl bg-gradient-to-r from-[#FAF8F5] via-[#FFFDF7] to-[#FDFBF7] border border-[#EBE8DF] p-4 sm:p-7 lg:p-9 mb-4 sm:mb-7 shadow-xs">
            <div className="flex flex-col lg:flex-row items-center justify-between gap-4 lg:gap-8">
              {/* Left Content */}
              <div className="max-w-2xl">
                <span
                  className="text-[11px] sm:text-xs font-extrabold tracking-wider uppercase block mb-1 font-sans"
                  style={{ color: '#D97706' }}
                >
                  PRINT CATALOGUE
                </span>

                <h1 className="text-xl sm:text-2xl lg:text-[28px] font-bold text-neutral-900 tracking-tight font-sans leading-tight">
                  Explore All Products
                </h1>

                <p className="mt-1 text-xs sm:text-sm text-neutral-500 font-sans leading-relaxed max-w-xl">
                  Choose from our wide range of business cards, marketing flyers, boxes, banners, and custom gifts with instant pricing.
                </p>
              </div>

              {/* Right Catalogue Hero Asset */}
              <div className="w-full lg:w-auto shrink-0 hidden sm:flex justify-center">
                <div className="relative w-full max-w-[420px] sm:max-w-[460px] aspect-[16/10] overflow-hidden rounded-xl border border-black/10 shadow-sm bg-white flex items-center justify-center">
                  <img
                    src="/images/catalogue-hero.jpg"
                    alt="Print Bazzar Catalogue"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2.5 MOBILE LEFT-SIDE FILTER DRAWER (Mobile Alone: lg:hidden) */}
        {mobileFilterOpen && (
          <div className="lg:hidden">
            {/* Backdrop Scrim */}
            <div
              className="fixed inset-0 bg-black/60 z-[150] transition-opacity duration-300 animate-in fade-in-50"
              onClick={() => setMobileFilterOpen(false)}
              aria-hidden="true"
            />

            {/* Slide-In Left Drawer */}
            <div
              className="fixed inset-y-0 left-0 w-[290px] xs:w-[320px] max-w-[85vw] bg-white z-[151] shadow-2xl flex flex-col animate-in slide-in-from-left duration-250 ease-out"
              role="dialog"
              aria-modal="true"
              aria-label="Filter Categories"
            >
              {/* Drawer Header */}
              <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#E5E7EB] bg-[#FAF8F5]">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-black" />
                  <span className="text-sm font-bold text-neutral-900 tracking-tight">Filter Categories</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(false)}
                  aria-label="Close category filter drawer"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-500 hover:text-black hover:bg-neutral-200/60 transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Scrollable Category List */}
              <div className="flex-1 overflow-y-auto p-3 space-y-1">
                <div className="px-2 py-1 text-[11px] font-mono font-bold text-neutral-400 uppercase tracking-wider">
                  Select Category ({sidebarCategories.length})
                </div>
                <div className="space-y-1">
                  {sidebarCategories.map((cat) => {
                    const isSelected =
                      cat.id === 'ALL'
                        ? selectedCatId === 'ALL'
                        : selectedCatId.toLowerCase() === cat.slug.toLowerCase() ||
                          selectedCatId.toLowerCase() === cat.id.toLowerCase();
                    const count = getCategoryCount(cat);
                    const Icon = cat.icon;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleSelectCategory(cat.slug)}
                        className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-[13px] font-medium transition-all text-left cursor-pointer active:scale-[0.99] ${
                          isSelected
                            ? 'bg-[#FFF9D6] text-black font-bold border-l-4 border-[#F4C41C] shadow-2xs'
                            : 'text-neutral-700 hover:bg-[#F8FAFC] hover:text-black'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isSelected ? 'text-black stroke-[2.2]' : 'text-neutral-500'
                            }`}
                          />
                          <span>{cat.name}</span>
                        </div>
                        <span
                          className={`text-xs font-mono px-2 py-0.5 rounded-full ${
                            isSelected
                              ? 'bg-[#F4C41C] text-black font-bold'
                              : 'bg-neutral-100 text-neutral-500'
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Drawer Bottom Action Bar */}
              <div className="p-3.5 border-t border-[#E5E7EB] bg-white flex items-center gap-2 shadow-xs">
                {selectedCatId !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => handleSelectCategory('ALL')}
                    className="flex-1 py-2.5 px-3 rounded-lg border border-neutral-300 text-xs font-bold text-neutral-700 hover:bg-neutral-100 transition-colors text-center cursor-pointer"
                  >
                    Reset All
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(false)}
                  className="flex-1 py-2.5 px-3 rounded-lg bg-[#F4C41C] text-black text-xs font-bold shadow-xs hover:bg-[#E0B212] transition-colors text-center cursor-pointer"
                >
                  View Results ({sortedAndFilteredProducts.length})
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 3. FULL-WIDTH CATALOGUE LAYOUT (NO SIDEBAR) */}
        <div className="w-full">
          <main ref={catalogueTopRef} className="w-full min-w-0">
            {selectedCatId === 'ALL' && !searchQuery.trim() ? (
              <div>
                <div className="pb-3 mb-5 border-b border-[#E5E7EB]">
                  <h2 className="text-lg sm:text-xl font-bold text-[#111827] tracking-tight">
                    All Product Categories
                  </h2>
                </div>
                {isLoading ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5">
                    {Array.from({ length: 10 }).map((_, idx) => (
                      <div key={idx} className="rounded-xl border border-[#E5E7EB] bg-white p-3 space-y-2.5">
                        <Skeleton className="aspect-[4/3] w-full rounded-lg" />
                        <Skeleton className="h-4 w-3/4 rounded" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5">
                    {categories
                      .filter((c) => c.isActive !== false && !c.parentId)
                      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
                      .map((cat) => {
                        const Icon = getCategoryIcon(cat.slug);
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => handleSelectCategory(cat.slug)}
                            className="group text-left rounded-xl border border-[#E5E7EB] bg-white overflow-hidden hover:border-[#F4C41C] hover:shadow-md transition-all cursor-pointer flex flex-col"
                          >
                            <div className="aspect-[4/3] w-full bg-[#FAF8F5] overflow-hidden flex items-center justify-center">
                              {cat.image ? (
                                <img
                                  src={resolveImageUrl(cat.image)}
                                  alt={cat.name}
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                  }}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                              ) : (
                                <Icon className="h-10 w-10 text-neutral-300" />
                              )}
                            </div>
                            <div className="p-3 sm:p-3.5 flex items-center justify-between gap-2">
                              <span className="text-sm font-bold text-neutral-900 group-hover:text-black line-clamp-2">
                                {cat.name}
                              </span>
                              <ChevronRight className="h-4 w-4 text-neutral-400 group-hover:text-black shrink-0 transition-colors" />
                            </div>
                          </button>
                        );
                      })}
                  </div>
                )}
              </div>
            ) : (
              <>
                {/* A. PRODUCT CATALOGUE TOOLBAR */}
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 mb-6 border-b border-[#E5E7EB]">
                  {/* Category Title with Live Filtered Count & Description */}
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold text-[#111827] tracking-tight flex items-baseline gap-2">
                      <span>{currentCategoryTitle}</span>
                      <span className="text-xs sm:text-sm font-semibold text-neutral-500 font-mono">
                        ({sortedAndFilteredProducts.length})
                      </span>
                    </h2>
                    {activeCategory?.description && (
                      <p className="text-xs sm:text-sm text-neutral-500 mt-1 max-w-2xl">
                        {activeCategory.description}
                      </p>
                    )}
                  </div>

                  {/* Premium Search & Sort Controls */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 lg:justify-end">
                    {/* Search Bar (350-380px desktop, 46px height, 8px radius, integrated #F4C41C button) */}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        setCurrentPage(1);
                      }}
                      className="flex items-center w-full sm:w-[360px] h-[46px] rounded-[8px] bg-white border border-neutral-300 focus-within:border-[#F4C41C] transition-colors overflow-hidden"
                    >
                      <Search className="h-4 w-4 text-black ml-3.5 shrink-0 pointer-events-none" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search products..."
                        className="flex-1 min-w-0 h-full px-2.5 text-[14px] text-black placeholder:text-neutral-400 bg-transparent focus:outline-none"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label="Clear search"
                          className="p-1.5 text-neutral-400 hover:text-black transition-colors cursor-pointer shrink-0"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="submit"
                        aria-label="Search products"
                        className="h-[34px] w-[38px] mr-1.5 rounded-[6px] bg-[#F4C41C] hover:bg-[#E0B212] text-black flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      >
                        <ArrowRight className="h-4 w-4 stroke-[2.2]" />
                      </button>
                    </form>

                    {/* Premium Sort By Dropdown (min 240px desktop, 46px height, 8px radius) */}
                    <div ref={sortDropdownRef} className="relative w-full sm:w-auto sm:min-w-[240px]">
                      {(() => {
                        const sortOptions = [
                          { value: 'featured', label: 'Recommended' },
                          { value: 'price-asc', label: 'Price: Low to High' },
                          { value: 'price-desc', label: 'Price: High to Low' },
                          { value: 'name-asc', label: 'Name: A to Z' },
                          { value: 'name-desc', label: 'Name: Z to A' },
                          { value: 'newest', label: 'Newest First' },
                        ];
                        const currentLabel =
                          sortOptions.find((o) => o.value === sortBy)?.label || 'Recommended';

                        return (
                          <>
                            <button
                              type="button"
                              onClick={() => setSortDropdownOpen((prev) => !prev)}
                              aria-haspopup="listbox"
                              aria-expanded={sortDropdownOpen}
                              className="w-full h-[46px] px-2.5 rounded-[8px] bg-white border border-neutral-300 hover:border-neutral-400 focus:outline-none focus:border-[#F4C41C] flex items-center justify-between gap-2.5 text-[14px] transition-colors cursor-pointer"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="w-[30px] h-[30px] rounded-[6px] bg-[#FFF9D6] flex items-center justify-center shrink-0">
                                  <ArrowUpDown className="h-4 w-4 text-black" />
                                </span>
                                <span className="text-neutral-500 shrink-0">Sort by:</span>
                                <span className="font-medium text-black truncate">{currentLabel}</span>
                              </div>
                              <ChevronDown
                                className={`h-4 w-4 text-black shrink-0 transition-transform duration-150 ${
                                  sortDropdownOpen ? 'rotate-180' : ''
                                }`}
                              />
                            </button>

                            {sortDropdownOpen && (
                              <ul
                                role="listbox"
                                aria-label="Sort products"
                                className="absolute right-0 mt-1.5 w-full min-w-[240px] rounded-[8px] bg-white border border-neutral-200 shadow-lg py-1.5 z-50"
                              >
                                {sortOptions.map((opt) => {
                                  const isSelected = sortBy === opt.value;
                                  return (
                                    <li key={opt.value} role="option" aria-selected={isSelected}>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSortBy(opt.value);
                                          setSortDropdownOpen(false);
                                        }}
                                        className={`w-full px-3 py-2 text-left text-[14px] text-black flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                          isSelected
                                            ? 'bg-[#FFF9D6] font-medium'
                                            : 'hover:bg-[#FFF9D6]/60'
                                        }`}
                                      >
                                        <span>{opt.label}</span>
                                        {isSelected && <Check className="h-4 w-4 text-black shrink-0" />}
                                      </button>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  </div>
                </div>

            {/* B. LOADING SKELETONS */}
            {isLoading && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
                {[...Array(8)].map((_, i) => (
                  <div
                    key={i}
                    className="bg-white rounded-xl sm:rounded-[14px] border border-[#E5E7EB] p-2.5 sm:p-3.5 space-y-2 sm:space-y-3"
                  >
                    <Skeleton className="aspect-square w-full rounded-[10px]" />
                    <Skeleton className="h-3.5 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                    <div className="pt-1.5 flex justify-between items-center">
                      <Skeleton className="h-4 sm:h-5 w-14 sm:w-20" />
                      <Skeleton className="h-7 sm:h-8 w-16 sm:w-24 rounded-[5px]" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* C. EMPTY STATE (NO RESULTS) */}
            {!isLoading && sortedAndFilteredProducts.length === 0 && (
              <EmptyState
                icon={Printer}
                title={
                  searchQuery
                    ? `No products matching "${searchQuery}"`
                    : `No products in ${currentCategoryTitle}`
                }
                description={
                  searchQuery
                    ? 'Try searching with general terms such as visiting cards, standees, boxes, or flyers.'
                    : 'There are currently no products under this category. Select All Products or browse another category.'
                }
                action={
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setSelectedCatId('ALL');
                      setSearchQuery('');
                      router.replace('/products');
                    }}
                  >
                    Reset Filters & View All
                  </Button>
                }
              />
            )}

            {/* D. PRODUCT GRID (MAIN CATEGORY DIRECT + SUBCATEGORY SECTIONS, OR FLAT 4-COL GRID) */}
            {!isLoading && sortedAndFilteredProducts.length > 0 && (() => {
              const childSubcats =
                activeCategory && !activeCategory.parentId
                  ? categories
                      .filter((c) => c.parentId === activeCategory.id && c.isActive !== false)
                      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
                  : [];

              const renderProductGrid = (items: DynamicProduct[]) => (
                <div className="flex flex-nowrap items-stretch gap-3 sm:gap-4 overflow-x-auto scroll-smooth py-1 snap-x snap-mandatory [&::-webkit-scrollbar]:hidden lg:grid lg:grid-cols-5 lg:gap-5 lg:overflow-visible">
                  {items.map((product) => {
                    const primaryImage =
                      product.images?.find((img) => img.isPrimary)?.url ||
                      product.images?.[0]?.url ||
                      null;
                    const pricing = resolveProductCardPricing(product);

                    return (
                      <div
                        key={product.id}
                        className="flex-none w-[calc((100%-12px)/2)] sm:w-[calc((100%-2*16px)/3)] lg:w-auto snap-start"
                      >
                        <ProductCard
                          id={product.id}
                          name={product.name}
                          subtitle={
                            product.keyPoints && product.keyPoints.length > 0
                              ? product.keyPoints.slice(0, 2).join(' • ')
                              : product.defaultSize || product.description || product.category?.name
                          }
                          categoryName={product.category?.name}
                          price={pricing.sellingPrice}
                          originalPrice={pricing.originalPrice}
                          discountPercent={pricing.discountPercent}
                          minQuantity={pricing.minQuantity}
                          quantityStep={product.quantityStep}
                          maxQuantity={product.maxQuantity}
                          href={`/products/${product.slug}`}
                          image={primaryImage}
                          badge={(product as any).badge || null}
                        />
                      </div>
                    );
                  })}
                </div>
              );

              if (activeCategory && !activeCategory.parentId && childSubcats.length > 0) {
                const directProducts = sortedAndFilteredProducts.filter(
                  (p) => (p.categoryId || '').toLowerCase() === activeCategory.id.toLowerCase(),
                );
                return (
                  <div className="space-y-10">
                    {directProducts.length > 0 && renderProductGrid(directProducts)}
                    {childSubcats.map((sub) => {
                      const subProducts = sortedAndFilteredProducts.filter(
                        (p) => (p.categoryId || '').toLowerCase() === sub.id.toLowerCase(),
                      );
                      if (subProducts.length === 0) return null;
                      return (
                        <section key={sub.id} className="space-y-4">
                          <div className="flex items-center gap-2.5">
                            <span className="w-1.5 h-6 rounded-full bg-[#F4C41C] shrink-0" />
                            <h3 className="text-lg sm:text-xl font-bold text-[#111827] tracking-tight">
                              {sub.name}
                            </h3>
                          </div>
                          {renderProductGrid(subProducts)}
                        </section>
                      );
                    })}
                  </div>
                );
              }

              return renderProductGrid(paginatedProducts);
            })()}

            {/* E. PAGINATION (DISPLAYED WHEN PRODUCTS GO BEYOND 4 ROWS / 16 ITEMS) */}
            {!isLoading && totalPages > 1 && (
              <div className="pt-8 sm:pt-10 pb-4 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-[#E5E7EB] mt-8">
                <div className="text-xs sm:text-sm text-neutral-500 font-medium text-center sm:text-left">
                  Showing <strong className="text-neutral-900 font-semibold font-mono">{(currentPage - 1) * ITEMS_PER_PAGE + 1}</strong> to{' '}
                  <strong className="text-neutral-900 font-semibold font-mono">
                    {Math.min(currentPage * ITEMS_PER_PAGE, totalProducts)}
                  </strong>{' '}
                  of <strong className="text-neutral-900 font-semibold font-mono">{totalProducts}</strong> products
                </div>

                <div className="flex items-center gap-1.5 select-none">
                  {/* Previous Button */}
                  <button
                    type="button"
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage <= 1}
                    className="inline-flex items-center gap-1 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-[8px] border border-neutral-200 bg-white text-xs sm:text-sm font-semibold text-neutral-700 hover:bg-neutral-50 hover:text-black disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-2xs"
                    aria-label="Previous Page"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span className="hidden xs:inline">Previous</span>
                  </button>

                  {/* Page Numbers */}
                  <div className="flex items-center gap-1">
                    {Array.from({ length: totalPages }, (_, idx) => idx + 1)
                      .filter((page) => {
                        if (totalPages <= 5) return true;
                        if (page === 1 || page === totalPages) return true;
                        return Math.abs(page - currentPage) <= 1;
                      })
                      .map((page, idx, arr) => {
                        const prevPage = arr[idx - 1];
                        const hasGap = prevPage && page - prevPage > 1;

                        return (
                          <React.Fragment key={page}>
                            {hasGap && (
                              <span className="px-1 text-neutral-400 text-xs">...</span>
                            )}
                            <button
                              type="button"
                              onClick={() => handlePageChange(page)}
                              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-[8px] text-xs sm:text-sm font-bold flex items-center justify-center transition-colors cursor-pointer ${
                                currentPage === page
                                  ? 'bg-[#F4C41C] text-black border border-neutral-300 shadow-xs'
                                  : 'bg-white text-neutral-700 hover:bg-neutral-50 hover:text-black border border-neutral-200'
                              }`}
                              aria-label={`Page ${page}`}
                              aria-current={currentPage === page ? 'page' : undefined}
                            >
                              {page}
                            </button>
                          </React.Fragment>
                        );
                      })}
                  </div>

                  {/* Next Button */}
                  <button
                    type="button"
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage >= totalPages}
                    className="inline-flex items-center gap-1 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-[8px] border border-neutral-200 bg-white text-xs sm:text-sm font-semibold text-neutral-700 hover:bg-neutral-50 hover:text-black disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-2xs"
                    aria-label="Next Page"
                  >
                    <span className="hidden xs:inline">Next</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
              </>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-white flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="h-9 w-9 rounded-full border-3 border-black border-t-[#F4C41C] animate-spin" />
            <span className="text-xs font-mono font-semibold text-slate-500">
              Loading Print Catalogue...
            </span>
          </div>
        </div>
      }
    >
      <ProductsCatalogueContent />
    </Suspense>
  );
}
