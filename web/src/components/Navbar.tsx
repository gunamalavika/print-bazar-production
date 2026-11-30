'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback, Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  ShoppingCart,
  Heart,
  Search,
  Truck,
  User,
  ChevronDown,
  ChevronRight,
  ArrowRight,
  LogOut,
  Sparkles,
  Menu,
  X,
  Layers,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { useWishlist } from '@/lib/wishlist';
import { api, ProductCategoryItem } from '@/lib/api';
import { SearchDrawer } from '@/components/search/SearchDrawer';
import { TopMarqueeBar } from '@/components/TopMarqueeBar';

interface NavCategoryNode extends ProductCategoryItem {
  subcategories: ProductCategoryItem[];
}

function SearchParamSync({ onChange }: { onChange: (cat: string) => void }) {
  const searchParams = useSearchParams();
  const cat = (
    searchParams.get('category') ||
    searchParams.get('categoryId') ||
    ''
  )
    .trim()
    .toLowerCase();

  useEffect(() => {
    onChange(cat);
  }, [cat, onChange]);

  return null;
}

export function Navbar() {
  const pathname = usePathname();
  const [activeCategoryParam, setActiveCategoryParam] = useState('');

  const { user, isAuthenticated, logout, getRoleDestination } = useAuth();
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchDrawerOpen, setSearchDrawerOpen] = useState(false);
  const [cartCount, setCartCount] = useState<number>(0);
  const { wishlistCount } = useWishlist();

  const [rawCategories, setRawCategories] = useState<ProductCategoryItem[]>([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [expandedMobileCatIds, setExpandedMobileCatIds] = useState<Record<string, boolean>>({});
  const [visibleCount, setVisibleCount] = useState<number>(99);

  const userDropdownRef = useRef<HTMLDivElement>(null);
  const navBarRef = useRef<HTMLDivElement>(null);
  const navRightRef = useRef<HTMLDivElement>(null);
  const allProductsRef = useRef<HTMLAnchorElement>(null);
  const measureItemRefs = useRef<(HTMLSpanElement | null)[]>([]);

  // Fetch active categories from backend preserving sortOrder
  useEffect(() => {
    let isMounted = true;
    api
      .getCategories()
      .then((data) => {
        if (!isMounted) return;
        const list = Array.isArray(data) ? data : [];
        const active = list
          .filter((c) => c.isActive !== false)
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
        setRawCategories(active);
      })
      .catch((err) => {
        console.warn('Failed to load header categories:', err);
      })
      .finally(() => {
        if (isMounted) setIsLoadingCategories(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Build top-level categories + subcategories tree
  const navCategories = useMemo<NavCategoryNode[]>(() => {
    if (rawCategories.length === 0) return [];
    const roots = rawCategories.filter((c) => !c.parentId);
    const topLevel = roots.length > 0 ? roots : rawCategories;
    return topLevel.map((root) => ({
      ...root,
      subcategories: rawCategories
        .filter((sub) => sub.parentId === root.id && sub.isActive !== false)
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
    }));
  }, [rawCategories]);

  // Compute how many categories fit in the single desktop row; overflow goes to "More"
  const recalcVisibleCategories = useCallback(() => {
    const barEl = navBarRef.current;
    if (!barEl || navCategories.length === 0) return;

    const totalWidth = barEl.clientWidth;
    if (totalWidth < 500) return;

    const allBtnWidth = allProductsRef.current?.offsetWidth || 115;
    const rightWidth = navRightRef.current?.offsetWidth || 140;
    const moreBtnWidth = 92;
    const gap = 6;
    const reserved = allBtnWidth + rightWidth + 32;
    const availableForCats = totalWidth - reserved;

    let used = 0;
    let fitCount = 0;
    const widths = navCategories.map(
      (_, i) => (measureItemRefs.current[i]?.offsetWidth || 0) + gap
    );
    if (widths.some((w) => w <= gap)) return;

    const totalAllWidth = widths.reduce((sum, w) => sum + w, 0);
    if (totalAllWidth <= availableForCats) {
      setVisibleCount(navCategories.length);
      return;
    }

    const availableWithMore = availableForCats - moreBtnWidth;
    for (let i = 0; i < widths.length; i++) {
      if (used + widths[i] <= availableWithMore) {
        used += widths[i];
        fitCount++;
      } else {
        break;
      }
    }
    setVisibleCount(Math.max(1, fitCount));
  }, [navCategories]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      recalcVisibleCategories();
    });
    const observer = new ResizeObserver(() => {
      recalcVisibleCategories();
    });
    if (navBarRef.current) {
      observer.observe(navBarRef.current);
    }
    window.addEventListener('resize', recalcVisibleCategories);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('resize', recalcVisibleCategories);
    };
  }, [recalcVisibleCategories]);

  // Close menus on outside click or route change
  useEffect(() => {
    setOpenDropdownId(null);
    setMoreOpen(false);
    setMobileMenuOpen(false);
  }, [pathname, activeCategoryParam]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        userDropdownRef.current &&
        !userDropdownRef.current.contains(event.target as Node)
      ) {
        setUserDropdownOpen(false);
      }
      if (navBarRef.current && !navBarRef.current.contains(event.target as Node)) {
        setOpenDropdownId(null);
        setMoreOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Sync cart count from localStorage
  useEffect(() => {
    const updateCartCount = () => {
      try {
        const stored = localStorage.getItem('pb2_cart');
        if (stored) {
          const items = JSON.parse(stored);
          setCartCount(Array.isArray(items) ? items.length : 0);
        } else {
          setCartCount(0);
        }
      } catch {
        setCartCount(0);
      }
    };
    updateCartCount();
    window.addEventListener('storage', updateCartCount);
    window.addEventListener('cart-updated', updateCartCount);
    return () => {
      window.removeEventListener('storage', updateCartCount);
      window.removeEventListener('cart-updated', updateCartCount);
    };
  }, []);

  const handleLogout = async () => {
    setUserDropdownOpen(false);
    await logout();
  };

  const isCategoryActive = (cat: NavCategoryNode) => {
    if (pathname !== '/products') return false;
    if (!activeCategoryParam) return false;
    const slugMatch = (cat.slug || '').toLowerCase() === activeCategoryParam;
    const idMatch = (cat.id || '').toLowerCase() === activeCategoryParam;
    const subMatch = cat.subcategories.some(
      (s) =>
        (s.slug || '').toLowerCase() === activeCategoryParam ||
        (s.id || '').toLowerCase() === activeCategoryParam
    );
    return slugMatch || idMatch || subMatch;
  };

  const isAllProductsActive = pathname === '/products' && !activeCategoryParam;
  const visibleCategories = navCategories.slice(0, visibleCount);
  const overflowCategories = navCategories.slice(visibleCount);
  const isOverflowActive = overflowCategories.some(isCategoryActive);

  return (
    <div className="w-full max-w-full bg-white relative">
      <Suspense fallback={null}>
        <SearchParamSync onChange={setActiveCategoryParam} />
      </Suspense>
      {/* 1. STICKY MAIN STOREFRONT HEADER BAR */}
      <div className="w-full max-w-full bg-white border-b border-[#E5E5E5] sticky top-0 z-50 shadow-2xs">
        <TopMarqueeBar />

        <header className="px-3 sm:px-8 py-2 sm:py-2.5 bg-white w-full relative z-30">
          <div className="mx-auto max-w-7xl flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
            {/* Brand Logo */}
            <Link
              href="/"
              className="flex items-center group flex-shrink-0"
              aria-label="Print Bazzar Home"
            >
              <Image
                src="/brand-logo.png"
                alt="Print Bazzar"
                width={160}
                height={30}
                priority
                style={{ width: 'auto', height: 'auto' }}
                className="h-[17px] xs:h-[18px] sm:h-[24px] md:h-[28px] lg:h-[30px] w-auto object-contain transition-transform duration-200 group-hover:scale-102"
              />
            </Link>

            {/* Right Actions */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 flex-shrink-0">
              {/* Search Icon Button */}
              <button
                type="button"
                onClick={() => setSearchDrawerOpen(true)}
                aria-label="Open search drawer"
                className="relative w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center text-black rounded-full hover:bg-neutral-100 transition-colors group cursor-pointer shrink-0"
                title="Search products"
              >
                <Search className="h-[18px] w-[18px] sm:h-[20px] sm:w-[20px] text-black group-hover:scale-110 transition-transform" />
              </button>

              {/* Wishlist Button */}
              <Link
                href="/wishlist"
                className="relative w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center text-black rounded-full hover:bg-neutral-100 transition-colors group shrink-0"
                title="Saved Wishlist"
                aria-label="Wishlist"
              >
                <div className="relative flex items-center justify-center">
                  <Heart className="h-[18px] w-[18px] sm:h-[20px] sm:w-[20px] text-black group-hover:scale-110 transition-transform" />
                  {wishlistCount > 0 && (
                    <span className="absolute -top-1 -right-1 sm:-top-1.5 sm:-right-1.5 min-w-[15px] sm:min-w-[17px] h-[15px] sm:h-[17px] px-0.5 rounded-full bg-[#FFED00] text-black font-bold text-[8.5px] sm:text-[9px] flex items-center justify-center border border-black shadow-xs">
                      {wishlistCount > 99 ? '99+' : wishlistCount}
                    </span>
                  )}
                </div>
              </Link>

              {/* Cart Button - Hidden on mobile alone */}
              <Link
                href="/cart"
                className="relative hidden sm:flex w-9 h-9 items-center justify-center text-black rounded-full hover:bg-neutral-100 transition-colors group shrink-0"
                title="Shopping Cart"
                aria-label="Shopping Cart"
              >
                <div className="relative flex items-center justify-center">
                  <ShoppingCart className="h-[20px] w-[20px] text-black group-hover:scale-110 transition-transform" />
                  {cartCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[17px] h-[17px] px-0.5 rounded-full bg-[#FFED00] text-black font-bold text-[9px] flex items-center justify-center border border-black shadow-xs">
                      {cartCount > 99 ? '99+' : cartCount}
                    </span>
                  )}
                </div>
              </Link>

              {/* User Profile or Login */}
              {isAuthenticated && user ? (
                <div ref={userDropdownRef} className="relative z-50 shrink-0 hidden sm:block">
                  <button
                    type="button"
                    onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                    aria-label="User Account Menu"
                    className="flex items-center gap-2 px-3 py-1.5 rounded-[8px] border border-[#E5E7EB] hover:border-black text-[13px] font-semibold text-black bg-white transition cursor-pointer shadow-2xs"
                  >
                    <div className="h-5 w-5 rounded-full bg-[#FFED00] text-black font-bold text-[10px] flex items-center justify-center border border-black/10">
                      {user.fullName.charAt(0).toUpperCase()}
                    </div>
                    <span className="max-w-[120px] truncate">
                      {user.fullName.split(' ')[0]}
                    </span>
                    <ChevronDown className="h-3 w-3 text-[#64748B]" />
                  </button>

                  {userDropdownOpen && (
                    <div className="absolute right-0 top-full mt-2 w-56 bg-white border border-[#E5E7EB] rounded-[8px] shadow-2xl py-2 text-xs text-black z-[9999] animate-in fade-in-50 zoom-in-95 duration-150 divide-y divide-[#E5E7EB]">
                      <div className="px-4 py-2 bg-[#F8F8F8]">
                        <p className="font-semibold text-black truncate">{user.fullName}</p>
                        <p className="text-[11px] text-[#737373] font-mono truncate">{user.email}</p>
                        <span className="inline-block mt-1 font-mono text-[9px] font-semibold px-1.5 py-0.5 rounded bg-[#FEFCE8] text-[#854D0E] border border-yellow-200">
                          {user.role.replace(/_/g, ' ')}
                        </span>
                      </div>

                      <div className="py-1">
                        <Link
                          href="/account"
                          onClick={() => setUserDropdownOpen(false)}
                          className="flex items-center gap-2 px-4 py-2 hover:bg-[#F5F5F5] font-normal text-black"
                        >
                          <User className="h-3.5 w-3.5 text-[#737373]" />
                          <span>Customer Portal</span>
                        </Link>

                        <Link
                          href="/account/orders"
                          onClick={() => setUserDropdownOpen(false)}
                          className="flex items-center gap-2 px-4 py-2 hover:bg-[#F5F5F5] font-normal text-black"
                        >
                          <Layers className="h-3.5 w-3.5 text-[#737373]" />
                          <span>Order History</span>
                        </Link>

                        {user.role !== 'CUSTOMER' && (
                          <Link
                            href={getRoleDestination(user.role)}
                            onClick={() => setUserDropdownOpen(false)}
                            className="flex items-center justify-between px-4 py-2 hover:bg-[#FEFCE8] font-semibold text-black border-t border-[#E5E5E5] my-1"
                          >
                            <span>Staff ERP Console</span>
                            <ArrowRight className="h-3.5 w-3.5 text-black" />
                          </Link>
                        )}
                      </div>

                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2 px-4 py-2 hover:bg-[#FEF2F2] text-[#B91C1C] font-semibold text-left transition-colors cursor-pointer"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  href="/login"
                  className="hidden sm:inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#FFED00] text-black text-[13px] font-bold border border-black/10 shadow-xs hover:bg-[#F2E100] transition-colors cursor-pointer shrink-0"
                >
                  <User className="h-4 w-4" />
                  <span>Login</span>
                </Link>
              )}

              {/* Mobile Menu Toggle Button */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label={mobileMenuOpen ? 'Close menu' : 'Open categories menu'}
                aria-expanded={mobileMenuOpen}
                className="md:hidden w-8 h-8 flex items-center justify-center rounded-full hover:bg-neutral-100 text-black transition-colors cursor-pointer shrink-0"
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </header>
      </div>

      {/* 2. DESKTOP DYNAMIC CATEGORY NAVIGATION BAR */}
      <nav
        className="hidden md:block bg-white border-b border-[#E5E7EB] px-4 sm:px-8 py-2 relative z-40"
        aria-label="Product Categories Navigation"
      >
        <div
          ref={navBarRef}
          className="mx-auto max-w-7xl flex items-center justify-between gap-4 relative"
        >
          {/* Offscreen measurement strip for accurate width-based overflow calculation */}
          <div
            aria-hidden="true"
            className="absolute opacity-0 pointer-events-none flex items-center gap-1.5 text-[13px] font-medium whitespace-nowrap -z-10"
          >
            {navCategories.map((cat, idx) => (
              <span
                key={`measure-${cat.id}`}
                ref={(el) => {
                  measureItemRefs.current[idx] = el;
                }}
                className="px-3 py-1.5 inline-flex items-center gap-1"
              >
                <span>{cat.name}</span>
                {cat.subcategories.length > 0 && <ChevronDown className="h-3.5 w-3.5" />}
              </span>
            ))}
          </div>

          {/* Visible Single Horizontal Row */}
          <div className="flex items-center gap-1.5 text-[13px] font-medium min-w-0">
            <Link
              ref={allProductsRef}
              href="/products"
              className={`px-3 py-1.5 rounded-[6px] whitespace-nowrap transition-colors flex items-center gap-1.5 shrink-0 ${
                isAllProductsActive
                  ? 'bg-[#FFED00] text-black font-semibold shadow-xs'
                  : 'text-[#64748B] hover:text-[#080808] hover:bg-[#F8FAFC]'
              }`}
            >
              <Layers className="h-3.5 w-3.5 text-black" />
              <span>All Products</span>
            </Link>

            {isLoadingCategories && navCategories.length === 0 && (
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <div key={n} className="h-7 w-24 rounded-[6px] bg-neutral-100 animate-pulse" />
                ))}
              </div>
            )}

            {visibleCategories.map((cat) => {
              const active = isCategoryActive(cat);
              const hasSubs = cat.subcategories.length > 0;
              const isOpen = openDropdownId === cat.id;

              return (
                <div
                  key={cat.id}
                  className="relative shrink-0"
                  onMouseEnter={() => {
                    if (hasSubs) setOpenDropdownId(cat.id);
                  }}
                  onMouseLeave={() => {
                    if (hasSubs) setOpenDropdownId((prev) => (prev === cat.id ? null : prev));
                  }}
                >
                  <Link
                    href={`/products?category=${encodeURIComponent(cat.slug || cat.id)}`}
                    className={`px-3 py-1.5 rounded-[6px] whitespace-nowrap transition-colors flex items-center gap-1 ${
                      active
                        ? 'bg-[#FFED00] text-black font-semibold shadow-xs'
                        : 'text-[#64748B] hover:text-[#080808] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <span>{cat.name}</span>
                    {hasSubs && (
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform duration-150 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    )}
                  </Link>

                  {/* Subcategories Dropdown */}
                  {hasSubs && isOpen && (
                    <div className="absolute left-0 top-full pt-1.5 z-50 min-w-[200px]">
                      <div className="bg-white border border-neutral-200 rounded-xl shadow-xl py-1.5">
                        {cat.subcategories.map((sub) => {
                          const subActive =
                            pathname === '/products' &&
                            ((sub.slug || '').toLowerCase() === activeCategoryParam ||
                              (sub.id || '').toLowerCase() === activeCategoryParam);
                          return (
                            <Link
                              key={sub.id}
                              href={`/products?category=${encodeURIComponent(sub.slug || sub.id)}`}
                              className={`block px-3.5 py-2 text-[12.5px] transition-colors ${
                                subActive
                                  ? 'bg-[#FFED00]/30 text-black font-semibold'
                                  : 'text-neutral-700 hover:bg-neutral-50 hover:text-black'
                              }`}
                            >
                              {sub.name}
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Overflow "More" Dropdown */}
            {overflowCategories.length > 0 && (
              <div
                className="relative shrink-0"
                onMouseEnter={() => setMoreOpen(true)}
                onMouseLeave={() => setMoreOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => setMoreOpen((prev) => !prev)}
                  aria-expanded={moreOpen}
                  className={`px-3 py-1.5 rounded-[6px] whitespace-nowrap transition-colors flex items-center gap-1 cursor-pointer ${
                    isOverflowActive
                      ? 'bg-[#FFED00] text-black font-semibold shadow-xs'
                      : 'text-[#64748B] hover:text-[#080808] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <span>More</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-150 ${
                      moreOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {moreOpen && (
                  <div className="absolute right-0 top-full pt-1.5 z-50 min-w-[220px]">
                    <div className="bg-white border border-neutral-200 rounded-xl shadow-xl py-1.5 max-h-[65vh] overflow-y-auto">
                      {overflowCategories.map((cat) => {
                        const active = isCategoryActive(cat);
                        return (
                          <div key={cat.id}>
                            <Link
                              href={`/products?category=${encodeURIComponent(cat.slug || cat.id)}`}
                              onClick={() => setMoreOpen(false)}
                              className={`flex items-center justify-between px-3.5 py-2 text-[13px] transition-colors ${
                                active
                                  ? 'bg-[#FFED00]/30 text-black font-semibold'
                                  : 'text-neutral-800 hover:bg-neutral-50 hover:text-black'
                              }`}
                            >
                              <span>{cat.name}</span>
                              {cat.subcategories.length > 0 && (
                                <ChevronRight className="h-3.5 w-3.5 text-neutral-400" />
                              )}
                            </Link>
                            {cat.subcategories.length > 0 && (
                              <div className="pl-4 border-l border-neutral-100 ml-3 mb-1">
                                {cat.subcategories.map((sub) => (
                                  <Link
                                    key={sub.id}
                                    href={`/products?category=${encodeURIComponent(sub.slug || sub.id)}`}
                                    onClick={() => setMoreOpen(false)}
                                    className="block px-3 py-1.5 text-xs text-neutral-600 hover:text-black hover:bg-neutral-50 rounded-md"
                                  >
                                    {sub.name}
                                  </Link>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Action */}
          <div
            ref={navRightRef}
            className="flex items-center gap-3 text-[13px] text-[#525252] flex-shrink-0 font-medium"
          >
            <Link
              href="/products"
              className="hover:text-black flex items-center gap-1.5 font-bold text-black transition-colors whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5 text-black" />
              <span>Full Catalogue ➔</span>
            </Link>
          </div>
        </div>
      </nav>

      {/* 3. MOBILE & TABLET DRAWER */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-[#E5E5E5] p-4 space-y-4 animate-in slide-in-from-top-2 duration-150 relative z-40">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setSearchDrawerOpen(true);
            }}
            className="w-full h-9 pl-9 pr-4 text-[13px] bg-[#F5F5F5] border border-[#E5E5E5] rounded-[8px] text-left text-[#737373] relative flex items-center cursor-pointer"
          >
            <Search className="h-4 w-4 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2" />
            <span>Search for products...</span>
          </button>

          <div className="space-y-1 max-h-[60vh] overflow-y-auto">
            <p className="text-[10px] font-mono font-bold text-[#737373] uppercase tracking-wider px-2 pb-1">
              Browse Categories
            </p>
            <Link
              href="/products"
              onClick={() => setMobileMenuOpen(false)}
              className={`block px-3 py-2 text-[13px] font-semibold rounded-[6px] ${
                isAllProductsActive
                  ? 'bg-[#FFED00] text-black'
                  : 'text-black hover:bg-[#F5F5F5]'
              }`}
            >
              All Products
            </Link>

            {navCategories.map((cat) => {
              const active = isCategoryActive(cat);
              const hasSubs = cat.subcategories.length > 0;
              const isExpanded = Boolean(expandedMobileCatIds[cat.id]);

              return (
                <div key={cat.id} className="space-y-0.5">
                  <div className="flex items-center justify-between gap-1">
                    <Link
                      href={`/products?category=${encodeURIComponent(cat.slug || cat.id)}`}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex-1 px-3 py-2 text-[13px] font-medium rounded-[6px] ${
                        active
                          ? 'bg-[#FFED00] text-black font-semibold'
                          : 'text-black hover:bg-[#F5F5F5]'
                      }`}
                    >
                      {cat.name}
                    </Link>
                    {hasSubs && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedMobileCatIds((prev) => ({
                            ...prev,
                            [cat.id]: !prev[cat.id],
                          }))
                        }
                        aria-label={`Toggle ${cat.name} subcategories`}
                        className="p-2 text-neutral-500 hover:text-black rounded-md hover:bg-neutral-100 cursor-pointer"
                      >
                        <ChevronDown
                          className={`h-4 w-4 transition-transform ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    )}
                  </div>

                  {hasSubs && isExpanded && (
                    <div className="pl-4 ml-3 border-l border-neutral-200 space-y-0.5">
                      {cat.subcategories.map((sub) => (
                        <Link
                          key={sub.id}
                          href={`/products?category=${encodeURIComponent(sub.slug || sub.id)}`}
                          onClick={() => setMobileMenuOpen(false)}
                          className="block px-3 py-1.5 text-xs text-neutral-700 hover:text-black hover:bg-neutral-50 rounded-md"
                        >
                          {sub.name}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t border-[#E5E5E5] flex items-center justify-between">
            <Link
              href="/tracking"
              onClick={() => setMobileMenuOpen(false)}
              className="text-[13px] font-medium text-black flex items-center gap-1.5"
            >
              <Truck className="h-4 w-4 text-[#737373]" />
              <span>Track Order</span>
            </Link>
            <Link
              href="/products"
              onClick={() => setMobileMenuOpen(false)}
              className="bg-[#FFED00] text-black font-semibold text-[13px] px-3 py-1.5 rounded-[6px] border border-black/10"
            >
              Explore All ➔
            </Link>
          </div>
        </div>
      )}

      {/* 4. SEARCH SIDE DRAWER */}
      <SearchDrawer
        isOpen={searchDrawerOpen}
        onClose={() => setSearchDrawerOpen(false)}
      />
    </div>
  );
}
