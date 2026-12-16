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
  Headphones,
  FileText,
} from 'lucide-react';
import { RequestQuoteModal } from '@/components/store/RequestQuoteModal';
import { useAuth } from '@/lib/auth-context';
import { useWishlist } from '@/lib/wishlist';
import { api, ResolvedNavMenu, ResolvedNavGroup } from '@/lib/api';
import { SearchDrawer } from '@/components/search/SearchDrawer';
import { TopMarqueeBar } from '@/components/TopMarqueeBar';
import { useSiteSettings, resolveSiteAssetUrl } from '@/lib/site-settings';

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
  const { settings } = useSiteSettings();
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchDrawerOpen, setSearchDrawerOpen] = useState(false);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (sessionStorage.getItem('pb2_quote_popup_shown') === '1') return;
    const blockedRoutes = ['/checkout', '/login', '/register'];
    if (blockedRoutes.some((r) => pathname?.startsWith(r))) return;

    const timer = window.setTimeout(() => {
      if (sessionStorage.getItem('pb2_quote_popup_shown') === '1') return;
      if (searchDrawerOpen || mobileMenuOpen) return;
      sessionStorage.setItem('pb2_quote_popup_shown', '1');
      setQuoteModalOpen(true);
    }, 10000);

    return () => window.clearTimeout(timer);
  }, [pathname, searchDrawerOpen, mobileMenuOpen]);
  const [cartCount, setCartCount] = useState<number>(0);
  const { wishlistCount } = useWishlist();

  const [resolvedMenus, setResolvedMenus] = useState<ResolvedNavMenu[]>([]);
  const [isLoadingMenus, setIsLoadingMenus] = useState(true);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [expandedMobileMenuIds, setExpandedMobileMenuIds] = useState<Record<string, boolean>>({});
  const [expandedMobileGroupIds, setExpandedMobileGroupIds] = useState<Record<string, boolean>>({});
  const [visibleCount, setVisibleCount] = useState<number>(99);

  const userDropdownRef = useRef<HTMLDivElement>(null);
  const navBarRef = useRef<HTMLDivElement>(null);
  const measureItemRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const hoverCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Fetch dynamic navigation & mega menu configuration from backend
  const loadPublicNavigation = useCallback(async () => {
    try {
      const data = await api.getPublicNavigation();
      setResolvedMenus(Array.isArray(data?.menus) ? data.menus : []);
    } catch (err) {
      console.warn('Failed to load header navigation:', err);
    } finally {
      setIsLoadingMenus(false);
    }
  }, []);

  useEffect(() => {
    loadPublicNavigation();
    const handleNavUpdated = () => {
      loadPublicNavigation();
    };
    window.addEventListener('pb_navigation_updated', handleNavUpdated);
    return () => {
      window.removeEventListener('pb_navigation_updated', handleNavUpdated);
    };
  }, [loadPublicNavigation]);

  // Compute how many main menus fit in the centered desktop row; overflow goes to "More"
  const recalcVisibleMenus = useCallback(() => {
    const barEl = navBarRef.current;
    if (!barEl || resolvedMenus.length === 0) return;

    const totalWidth = barEl.clientWidth;
    if (totalWidth < 500) return;

    const moreBtnWidth = 92;
    const gap = 8;
    const availableForMenus = totalWidth - 48;

    const widths = resolvedMenus.map(
      (_, i) => (measureItemRefs.current[i]?.offsetWidth || 0) + gap,
    );
    if (widths.some((w) => w <= gap)) return;

    const totalAllWidth = widths.reduce((sum, w) => sum + w, 0);
    if (totalAllWidth <= availableForMenus) {
      setVisibleCount(resolvedMenus.length);
      return;
    }

    let used = 0;
    let fitCount = 0;
    const availableWithMore = availableForMenus - moreBtnWidth;
    for (let i = 0; i < widths.length; i++) {
      if (used + widths[i] <= availableWithMore) {
        used += widths[i];
        fitCount++;
      } else {
        break;
      }
    }
    setVisibleCount(Math.max(1, fitCount));
  }, [resolvedMenus]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      recalcVisibleMenus();
    });
    const observer = new ResizeObserver(() => {
      recalcVisibleMenus();
    });
    if (navBarRef.current) {
      observer.observe(navBarRef.current);
    }
    window.addEventListener('resize', recalcVisibleMenus);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('resize', recalcVisibleMenus);
    };
  }, [recalcVisibleMenus]);

  // Close menus on route change
  useEffect(() => {
    setOpenMenuId(null);
    setMoreOpen(false);
    setMobileMenuOpen(false);
  }, [pathname, activeCategoryParam]);

  // Lock background page scrolling while mobile drawer is open
  useEffect(() => {
    if (mobileMenuOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [mobileMenuOpen]);

  // Close mega menu / dropdowns on outside click or Escape key
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        userDropdownRef.current &&
        !userDropdownRef.current.contains(event.target as Node)
      ) {
        setUserDropdownOpen(false);
      }
      if (navBarRef.current && !navBarRef.current.contains(event.target as Node)) {
        setOpenMenuId(null);
        setMoreOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenuId(null);
        setMoreOpen(false);
        setMobileMenuOpen(false);
        setUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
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

  const isMenuActive = useCallback(
    (menu: ResolvedNavMenu) => {
      if (menu.type === 'ALL_PRODUCTS') {
        return pathname === '/products' && !activeCategoryParam;
      }
      if (menu.href && menu.href !== '/products' && pathname === menu.href) {
        return true;
      }
      if (pathname === '/products' && activeCategoryParam) {
        if (
          (menu.categorySlug && menu.categorySlug.toLowerCase() === activeCategoryParam) ||
          (menu.categoryId && menu.categoryId.toLowerCase() === activeCategoryParam)
        ) {
          return true;
        }
        return menu.groups.some((grp) =>
          grp.items.some((item) => item.href.toLowerCase().includes(activeCategoryParam)),
        );
      }
      return false;
    },
    [pathname, activeCategoryParam],
  );

  const visibleMenus = resolvedMenus.slice(0, visibleCount);
  const overflowMenus = resolvedMenus.slice(visibleCount);
  const isOverflowActive = overflowMenus.some(isMenuActive);

  const activeMegaMenu = useMemo(
    () => resolvedMenus.find((m) => m.id === openMenuId && m.groups.length > 0) || null,
    [resolvedMenus, openMenuId],
  );

  const activeMegaColumns = useMemo(() => {
    if (!activeMegaMenu) return [];
    const colMap = new Map<number, ResolvedNavGroup[]>();
    for (const grp of activeMegaMenu.groups) {
      const col = Math.max(1, grp.column || 1);
      if (!colMap.has(col)) colMap.set(col, []);
      colMap.get(col)!.push(grp);
    }
    return Array.from(colMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([colNum, groups]) => ({
        colNum,
        groups: [...groups].sort((a, b) => a.order - b.order),
      }));
  }, [activeMegaMenu]);

  const scheduleCloseMenu = () => {
    if (hoverCloseTimerRef.current) clearTimeout(hoverCloseTimerRef.current);
    hoverCloseTimerRef.current = setTimeout(() => {
      setOpenMenuId(null);
    }, 120);
  };

  const cancelCloseMenu = () => {
    if (hoverCloseTimerRef.current) {
      clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  };

  return (
    <div className="w-full max-w-full bg-white relative">
      <Suspense fallback={null}>
        <SearchParamSync onChange={setActiveCategoryParam} />
      </Suspense>
      {/* 1. STICKY MAIN STOREFRONT HEADER BAR */}
      <div className="w-full max-w-full bg-white border-b border-[#E5E5E5] sticky top-0 z-50 shadow-2xs">
        <TopMarqueeBar />

        <header className="py-2 sm:py-2.5 bg-white w-full relative z-30">
          <div className="store-container flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
            {/* Brand Logo */}
            <Link
              href="/"
              className="flex items-center group flex-shrink-0"
              aria-label={`${settings.siteName || 'Print Bazzar'} Home`}
            >
              <img
                src={resolveSiteAssetUrl(settings.siteLogoUrl || '/brand-logo.png')}
                alt={settings.siteName || 'Print Bazzar'}
                className="h-[20px] xs:h-[22px] sm:h-[26px] md:h-[28px] lg:h-[32px] w-auto max-w-[150px] object-contain transition-transform duration-200 group-hover:scale-102"
              />
            </Link>

            {/* Right Actions */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 flex-shrink-0">
              {/* Search Icon Button */}
              {settings.showHeaderSearch !== false && (
              <button
                type="button"
                onClick={() => setSearchDrawerOpen(true)}
                aria-label="Open search drawer"
                className="relative w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center text-black rounded-full hover:bg-neutral-100 transition-colors group cursor-pointer shrink-0"
                title="Search products"
              >
                <Search className="h-[18px] w-[18px] sm:h-[20px] sm:w-[20px] text-black group-hover:scale-110 transition-transform" />
              </button>
              )}

              {/* Wishlist Button */}
              {settings.showHeaderWishlist !== false && (
              <Link
                href="/wishlist"
                className="relative w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center text-black rounded-full hover:bg-neutral-100 transition-colors group shrink-0"
                title="Saved Wishlist"
                aria-label="Wishlist"
              >
                <div className="relative flex items-center justify-center">
                  <Heart className="h-[18px] w-[18px] sm:h-[20px] sm:w-[20px] text-black group-hover:scale-110 transition-transform" />
                  {wishlistCount > 0 && (
                    <span className="absolute -top-1 -right-1 sm:-top-1.5 sm:-right-1.5 min-w-[15px] sm:min-w-[17px] h-[15px] sm:h-[17px] px-0.5 rounded-full bg-[#F4C41C] text-black font-bold text-[8.5px] sm:text-[9px] flex items-center justify-center border border-black shadow-xs">
                      {wishlistCount > 99 ? '99+' : wishlistCount}
                    </span>
                  )}
                </div>
              </Link>
              )}

              {/* Cart Button - Hidden on mobile alone */}
              {settings.showHeaderCart !== false && (
              <Link
                href="/cart"
                className="relative hidden sm:flex w-9 h-9 items-center justify-center text-black rounded-full hover:bg-neutral-100 transition-colors group shrink-0"
                title="Shopping Cart"
                aria-label="Shopping Cart"
              >
                <div className="relative flex items-center justify-center">
                  <ShoppingCart className="h-[20px] w-[20px] text-black group-hover:scale-110 transition-transform" />
                  {cartCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[17px] h-[17px] px-0.5 rounded-full bg-[#F4C41C] text-black font-bold text-[9px] flex items-center justify-center border border-black shadow-xs">
                      {cartCount > 99 ? '99+' : cartCount}
                    </span>
                  )}
                </div>
              </Link>
              )}

              {/* Customer Support Phone Block (Icon on mobile after Wishlist, full block on desktop) */}
              {settings.showHeaderSupport !== false && (settings.headerSupportPhone || settings.contactPhone) && (
              <a
                href={`tel:${(settings.headerSupportPhone || settings.contactPhone || '').replace(/\s+/g, '')}`}
                className="flex items-center justify-center lg:justify-start gap-2.5 w-8 h-8 sm:w-9 sm:h-9 lg:w-auto lg:h-auto lg:px-2.5 lg:py-1 rounded-full lg:rounded-lg hover:bg-neutral-100 transition-colors shrink-0"
                title={`${settings.headerSupportLabel || 'Customer Support'}: ${settings.headerSupportPhone || settings.contactPhone}`}
                aria-label={settings.headerSupportLabel || 'Customer Support'}
              >
                <Headphones className="h-[18px] w-[18px] sm:h-5 sm:w-5 text-black shrink-0" />
                <div className="hidden lg:block leading-tight">
                  <span className="block text-[13px] font-bold text-black whitespace-nowrap">
                    {settings.headerSupportPhone || settings.contactPhone}
                  </span>
                  <span className="block text-[11px] text-neutral-600 whitespace-nowrap">
                    {settings.headerSupportLabel || 'Customer Support'}
                  </span>
                </div>
              </a>
              )}

              {/* Mobile Menu Toggle Button (After Support Icon) */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label={mobileMenuOpen ? 'Close menu' : 'Open categories menu'}
                aria-expanded={mobileMenuOpen}
                className="md:hidden w-8 h-8 flex items-center justify-center rounded-full hover:bg-neutral-100 text-black transition-colors cursor-pointer shrink-0"
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>

              {/* User Profile or Login */}
              {isAuthenticated && user ? (
                <div ref={userDropdownRef} className="relative z-50 shrink-0 hidden sm:block">
                  <button
                    type="button"
                    onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                    aria-label="User Account Menu"
                    className="flex items-center gap-2 px-3 py-1.5 rounded-[8px] border border-[#E5E7EB] hover:border-black text-[13px] font-semibold text-black bg-white transition cursor-pointer shadow-2xs"
                  >
                    <div className="h-5 w-5 rounded-full bg-[#F4C41C] text-black font-bold text-[10px] flex items-center justify-center border border-black/10">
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
                  className="hidden sm:inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#F4C41C] text-black text-[13px] font-bold border border-black/10 shadow-xs hover:bg-[#E0B212] transition-colors cursor-pointer shrink-0"
                >
                  <User className="h-4 w-4" />
                  <span>Login</span>
                </Link>
              )}

              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined') {
                    sessionStorage.setItem('pb2_quote_popup_shown', '1');
                  }
                  setQuoteModalOpen(true);
                }}
                className="hidden sm:inline-flex items-center px-4 py-1.5 rounded-full bg-[#F4C41C] text-black text-[13px] font-bold border border-black/10 shadow-xs hover:bg-[#E0B212] transition-colors cursor-pointer shrink-0"
              >
                <span>Request a Quote</span>
              </button>
            </div>
          </div>
        </header>
      </div>

      {/* 2. DESKTOP DYNAMIC CENTERED NAVIGATION & FULL-WIDTH MEGA MENU */}
      {settings.showHeaderCategories !== false && (
        <nav
          ref={navBarRef}
          onMouseLeave={scheduleCloseMenu}
          onMouseEnter={cancelCloseMenu}
          className="hidden md:block bg-white border-b border-[#E5E7EB] relative z-40"
          aria-label="Main Storefront Navigation"
        >
          <div className="store-container py-2 relative">
            {/* Offscreen measurement strip for responsive tablet/desktop overflow */}
            <div
              aria-hidden="true"
              className="absolute opacity-0 pointer-events-none flex items-center gap-2 text-[13px] font-medium whitespace-nowrap -z-10"
            >
              {resolvedMenus.map((menu, idx) => (
                <span
                  key={`measure-${menu.id}`}
                  ref={(el) => {
                    measureItemRefs.current[idx] = el;
                  }}
                  className="px-3.5 py-1.5 inline-flex items-center gap-1"
                >
                  <span>{menu.name}</span>
                  {menu.groups.length > 0 && <ChevronDown className="h-3.5 w-3.5" />}
                </span>
              ))}
            </div>

            {/* Centered Horizontal Main Menu Row */}
            <div className="flex items-center justify-center gap-1.5 text-[13px] font-medium min-w-0">
              {isLoadingMenus && resolvedMenus.length === 0 && (
                <div className="flex items-center justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <div key={n} className="h-7 w-24 rounded-[6px] bg-neutral-100 animate-pulse" />
                  ))}
                </div>
              )}

              {visibleMenus.map((menu) => {
                const active = isMenuActive(menu);
                const hasGroups = menu.groups.length > 0;
                const isOpen = openMenuId === menu.id;

                return (
                  <div
                    key={menu.id}
                    className="relative shrink-0"
                    onMouseEnter={() => {
                      cancelCloseMenu();
                      setMoreOpen(false);
                      setOpenMenuId(hasGroups ? menu.id : null);
                    }}
                  >
                    <Link
                      href={menu.href || '/products'}
                      aria-expanded={hasGroups ? isOpen : undefined}
                      aria-haspopup={hasGroups ? 'true' : undefined}
                      onClick={(e) => {
                        if (hasGroups && openMenuId !== menu.id && menu.type === 'MEGA_MENU') {
                          e.preventDefault();
                          setOpenMenuId(menu.id);
                        } else {
                          setOpenMenuId(null);
                        }
                      }}
                      className={`px-3.5 py-1.5 rounded-[6px] whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                        active || isOpen
                          ? 'bg-[#F4C41C] text-black font-semibold shadow-2xs'
                          : 'text-[#52525B] hover:text-black hover:bg-[#F5F5F5]'
                      }`}
                    >
                      {menu.type === 'ALL_PRODUCTS' && <Layers className="h-3.5 w-3.5 text-black" />}
                      <span>{menu.name}</span>
                      {hasGroups && (
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition-transform duration-150 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      )}
                    </Link>
                  </div>
                );
              })}

              {/* Overflow "More" Dropdown for Tablet / Narrow Desktop */}
              {overflowMenus.length > 0 && (
                <div
                  className="relative shrink-0"
                  onMouseEnter={() => {
                    cancelCloseMenu();
                    setOpenMenuId(null);
                    setMoreOpen(true);
                  }}
                  onMouseLeave={() => setMoreOpen(false)}
                >
                  <button
                    type="button"
                    onClick={() => setMoreOpen((prev) => !prev)}
                    aria-expanded={moreOpen}
                    className={`px-3 py-1.5 rounded-[6px] whitespace-nowrap transition-colors flex items-center gap-1 cursor-pointer ${
                      isOverflowActive
                        ? 'bg-[#F4C41C] text-black font-semibold shadow-2xs'
                        : 'text-[#52525B] hover:text-black hover:bg-[#F5F5F5]'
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
                    <div className="absolute right-0 top-full pt-1.5 z-50 min-w-[230px]">
                      <div className="bg-white border border-[#E5E5E5] rounded-xl shadow-md py-1.5 max-h-[65vh] overflow-y-auto">
                        {overflowMenus.map((menu) => (
                          <div key={menu.id} className="border-b border-neutral-100 last:border-b-0 pb-1 mb-1 last:pb-0 last:mb-0">
                            <Link
                              href={menu.href || '/products'}
                              onClick={() => setMoreOpen(false)}
                              className={`flex items-center justify-between px-3.5 py-2 text-[13px] font-medium transition-colors ${
                                isMenuActive(menu)
                                  ? 'bg-[#F4C41C]/30 text-black font-semibold'
                                  : 'text-black hover:bg-neutral-50'
                              }`}
                            >
                              <span>{menu.name}</span>
                              {menu.groups.length > 0 && (
                                <ChevronRight className="h-3.5 w-3.5 text-neutral-400" />
                              )}
                            </Link>
                            {menu.groups.length > 0 && (
                              <div className="pl-4 border-l border-neutral-100 ml-3">
                                {menu.groups.map((grp) => (
                                  <div key={grp.id} className="py-1">
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 px-2 pb-0.5">
                                      {grp.title}
                                    </div>
                                    {grp.items.map((item) => (
                                      <Link
                                        key={item.id}
                                        href={item.href}
                                        onClick={() => setMoreOpen(false)}
                                        className="block px-2 py-1 text-xs text-neutral-700 hover:text-black hover:bg-neutral-50 rounded"
                                      >
                                        {item.label}
                                      </Link>
                                    ))}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Full-Width Multi-Column Mega Menu Dropdown */}
          {activeMegaMenu && activeMegaColumns.length > 0 && (
            <div
              onMouseEnter={cancelCloseMenu}
              onMouseLeave={scheduleCloseMenu}
              className="absolute left-0 right-0 top-full bg-white border-t border-b border-[#E5E5E5] shadow-md z-50"
            >
              <div className="store-container py-6 max-h-[70vh] overflow-y-auto">
                <div
                  className="grid gap-6"
                  style={{
                    gridTemplateColumns: `repeat(${Math.min(Math.max(activeMegaColumns.length, 1), 4)}, minmax(0, 1fr))`,
                  }}
                >
                  {activeMegaColumns.map((col, colIdx) => (
                    <div
                      key={`col-${col.colNum}`}
                      className={`space-y-5 ${
                        colIdx < activeMegaColumns.length - 1 ? 'md:border-r md:border-neutral-100 md:pr-5' : ''
                      }`}
                    >
                      {col.groups.map((group) => (
                        <div key={group.id} className="space-y-2">
                          <h4 className="text-[11px] font-bold uppercase tracking-wider text-black border-b border-neutral-200 pb-1.5">
                            {group.title}
                          </h4>
                          <ul className="space-y-1">
                            {group.items.map((item) => (
                              <li key={item.id}>
                                <Link
                                  href={item.href}
                                  onClick={() => setOpenMenuId(null)}
                                  className="group flex items-center justify-between gap-2 px-2 py-1.5 -mx-2 rounded-md text-[13px] text-neutral-700 hover:text-black transition-colors"
                                >
                                  <span className="truncate group-hover:font-medium">{item.label}</span>
                                  {item.badgeText && (
                                    <span
                                      className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wide shrink-0"
                                      style={{
                                        backgroundColor: item.badgeBgColor || '#F4C41C',
                                        color: item.badgeTextColor || '#000000',
                                      }}
                                    >
                                      {item.badgeText}
                                    </span>
                                  )}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </nav>
      )}

      {/* 3. MOBILE & TABLET LEFT-SIDE FLYOVER DRAWER */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[100] md:hidden flex">
          {/* Dark Backdrop */}
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />

          {/* Left Flyover Panel */}
          <aside className="relative w-[85%] max-w-[320px] h-full bg-white shadow-2xl flex flex-col z-10 animate-in slide-in-from-left duration-200">
            {/* Drawer Header */}
            <div className="px-4 py-3 border-b border-[#E5E5E5] flex items-center justify-between bg-white shrink-0">
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center"
                aria-label={`${settings.siteName || 'Print Bazzar'} Home`}
              >
                <img
                  src={resolveSiteAssetUrl(settings.siteLogoUrl || '/brand-logo.png')}
                  alt={settings.siteName || 'Print Bazzar'}
                  className="h-6 w-auto max-w-[140px] object-contain"
                />
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation drawer"
                className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-600 hover:text-black hover:bg-neutral-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Search Trigger */}
            {settings.showHeaderSearch !== false && (
              <div className="p-3.5 border-b border-neutral-100 shrink-0">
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
              </div>
            )}

            {/* All Menus & Submenus (3-Level Nested Accordions from Backend) */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-1">
              <p className="text-[10px] font-mono font-bold text-[#737373] uppercase tracking-wider px-2 pb-1">
                Navigation Menus
              </p>

              {resolvedMenus.map((menu) => {
                const active = isMenuActive(menu);
                const hasGroups = menu.groups.length > 0;
                const isMenuExpanded = Boolean(expandedMobileMenuIds[menu.id]);

                return (
                  <div key={menu.id} className="space-y-0.5">
                    <div className="flex items-center justify-between gap-1 min-h-[44px]">
                      <Link
                        href={menu.href || '/products'}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex-1 min-h-[44px] flex items-center px-3 py-2 text-[13px] font-medium rounded-[6px] ${
                          active
                            ? 'bg-[#F4C41C] text-black font-semibold'
                            : 'text-black hover:bg-[#F5F5F5]'
                        }`}
                      >
                        <span className="truncate">{menu.name}</span>
                      </Link>
                      {hasGroups && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedMobileMenuIds((prev) => ({
                              ...prev,
                              [menu.id]: !prev[menu.id],
                            }))
                          }
                          aria-expanded={isMenuExpanded}
                          aria-label={`Toggle ${menu.name} submenu groups`}
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center text-neutral-600 hover:text-black rounded-md hover:bg-neutral-100 cursor-pointer"
                        >
                          <ChevronDown
                            className={`h-4 w-4 transition-transform ${
                              isMenuExpanded ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                      )}
                    </div>

                    {/* Level 2: Submenu Groups */}
                    {hasGroups && isMenuExpanded && (
                      <div className="pl-3 ml-2 border-l border-neutral-200 space-y-1 pb-1">
                        {menu.groups.map((grp) => {
                          const isGroupExpanded = Boolean(expandedMobileGroupIds[grp.id]);
                          return (
                            <div key={grp.id} className="space-y-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedMobileGroupIds((prev) => ({
                                    ...prev,
                                    [grp.id]: !prev[grp.id],
                                  }))
                                }
                                aria-expanded={isGroupExpanded}
                                className="w-full min-h-[40px] flex items-center justify-between px-2.5 py-2 text-xs font-bold text-neutral-800 hover:text-black hover:bg-neutral-50 rounded-md cursor-pointer text-left"
                              >
                                <span className="truncate">{grp.title}</span>
                                <ChevronDown
                                  className={`h-3.5 w-3.5 text-neutral-500 shrink-0 transition-transform ${
                                    isGroupExpanded ? 'rotate-180' : ''
                                  }`}
                                />
                              </button>

                              {/* Level 3: Products / Links */}
                              {isGroupExpanded && (
                                <div className="pl-3 ml-2 border-l border-neutral-100 space-y-0.5 pb-1">
                                  {grp.items.map((item) => (
                                    <Link
                                      key={item.id}
                                      href={item.href}
                                      onClick={() => setMobileMenuOpen(false)}
                                      className="min-h-[38px] flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs text-neutral-700 hover:text-black rounded-md"
                                    >
                                      <span className="truncate">{item.label}</span>
                                      {item.badgeText && (
                                        <span
                                          className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0"
                                          style={{
                                            backgroundColor: item.badgeBgColor || '#F4C41C',
                                            color: item.badgeTextColor || '#000000',
                                          }}
                                        >
                                          {item.badgeText}
                                        </span>
                                      )}
                                    </Link>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-[#E5E5E5] bg-[#FAFAFA] space-y-3 shrink-0">
              {settings.showHeaderSupport !== false && (settings.headerSupportPhone || settings.contactPhone) && (
                <a
                  href={`tel:${(settings.headerSupportPhone || settings.contactPhone || '').replace(/\s+/g, '')}`}
                  className="flex items-center gap-2.5 p-2.5 rounded-lg bg-white border border-neutral-200 text-xs font-semibold text-black"
                >
                  <Headphones className="h-4 w-4 text-black shrink-0" />
                  <div className="leading-tight">
                    <span className="block font-bold">{settings.headerSupportPhone || settings.contactPhone}</span>
                    <span className="block text-[10px] text-neutral-500">{settings.headerSupportLabel || 'Customer Support'}</span>
                  </div>
                </a>
              )}

              <div className="flex items-center justify-between gap-2">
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
                  className="bg-[#F4C41C] text-black font-semibold text-[13px] px-3 py-1.5 rounded-[6px] border border-black/10"
                >
                  Explore All ➔
                </Link>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* 4. SEARCH SIDE DRAWER */}
      <SearchDrawer
        isOpen={searchDrawerOpen}
        onClose={() => setSearchDrawerOpen(false)}
      />

      {/* 5. REQUEST A QUOTE POPUP */}
      <RequestQuoteModal
        isOpen={quoteModalOpen}
        onClose={() => {
          setQuoteModalOpen(false);
          if (typeof window !== 'undefined') {
            sessionStorage.setItem('pb2_quote_popup_shown', '1');
          }
        }}
      />
    </div>
  );
}
