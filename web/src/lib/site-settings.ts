'use client';

import { useState, useEffect, useCallback } from 'react';
import { api, resolveImageUrl } from './api';

export type MarqueeIconType = 'truck' | 'shield' | 'clock' | 'sparkles' | 'tag' | 'award';

export interface SiteMarqueeItem {
  id: string;
  text: string;
  icon: MarqueeIconType;
  isActive: boolean;
}

export interface SiteClientLogo {
  id: string;
  name: string;
  imageUrl: string;
  row: 1 | 2;
  order: number;
  isActive: boolean;
}

export interface SiteFooterLink {
  id: string;
  label: string;
  href: string;
}

export interface SiteFooterColumn {
  id: string;
  title: string;
  links: SiteFooterLink[];
}

export interface SiteSocialLinks {
  facebook?: string;
  instagram?: string;
  youtube?: string;
  linkedin?: string;
  twitter?: string;
  pinterest?: string;
}

export interface SiteHeroImage {
  id: string;
  imageUrl: string;
  mobileImageUrl?: string;
  mobileAltText?: string;
  altText?: string;
  badgeText?: string;
  badgeBgColor?: string;
  badgeTextColor?: string;
  linkHref?: string;
  isActive: boolean;
  // Per-slide H1 title, description, buttons, colors & font
  title?: string;
  titleHighlight?: string;
  titleColor?: string;
  titleFontFamily?: string;
  description?: string;
  descriptionColor?: string;
  primaryBtnText?: string;
  primaryBtnHref?: string;
  primaryBtnBgColor?: string;
  primaryBtnTextColor?: string;
  secondaryBtnText?: string;
  secondaryBtnHref?: string;
  secondaryBtnBgColor?: string;
  secondaryBtnTextColor?: string;
  textPosition?: 'left' | 'center' | 'right';
}

export interface SiteSettings {
  heroImageUrl: string;
  heroMobileImageUrl?: string;
  heroAltText: string;
  heroBadgeText: string;
  heroTitle: string;
  heroHighlightText: string;
  heroTitleSuffix: string;
  heroDescription: string;
  heroPrimaryBtnText: string;
  heroPrimaryBtnHref: string;
  heroSecondaryBtnText: string;
  heroSecondaryBtnHref: string;
  heroBannerLinkHref: string;
  heroTitleColor?: string;
  heroTitleFontFamily?: string;
  heroDescriptionColor?: string;
  heroPrimaryBtnBgColor?: string;
  heroPrimaryBtnTextColor?: string;
  heroSecondaryBtnBgColor?: string;
  heroSecondaryBtnTextColor?: string;
  heroTextPosition?: 'left' | 'center' | 'right';
  showHeroTextOverlay: boolean;
  hideHeroTextOnMobile?: boolean;
  mobileBannerMode?: 'single' | 'separate';
  showHeroBadge: boolean;
  showHeroHeading: boolean;
  showHeroDescription: boolean;
  showHeroPrimaryBtn: boolean;
  showHeroSecondaryBtn: boolean;
  showHeroTrustPillars: boolean;
  heroAutoSlide: boolean;
  heroSlideIntervalSeconds: number;
  heroStartingPrice: string;
  heroStartingSubtitle: string;
  heroSlaTitle: string;
  heroSlaSubtitle: string;
  heroImages: SiteHeroImage[];
  marqueeItems: SiteMarqueeItem[];
  homeVisibleCategorySlugs?: string[];
  ourClientsEnabled?: boolean;
  clientLogos?: SiteClientLogo[];
  siteLogoUrl?: string;
  siteLogoDarkUrl?: string;
  siteName?: string;
  showHeaderSearch?: boolean;
  showHeaderWishlist?: boolean;
  showHeaderCart?: boolean;
  showHeaderCategories?: boolean;
  headerCatalogueText?: string;
  showHeaderSupport?: boolean;
  headerSupportPhone?: string;
  headerSupportLabel?: string;
  footerTagline?: string;
  footerTrustTitle?: string;
  footerTrustDescription?: string;
  footerCopyright?: string;
  footerColumns?: SiteFooterColumn[];
  showFooterPayments?: boolean;
  contactPhone?: string;
  contactEmail?: string;
  contactWhatsapp?: string;
  contactAddress?: string;
  contactHours?: string;
  socialLinks?: SiteSocialLinks;
  watchAndBuyEnabled?: boolean;
  watchAndBuyHeading?: string;
  updatedAt?: string;
}

export const HERO_FONT_OPTIONS = [
  { value: 'inherit', label: 'Default Font (Inter / Sans-Serif)' },
  { value: "'Poppins', sans-serif", label: 'Poppins (Geometric Punchy)' },
  { value: "'Montserrat', sans-serif", label: 'Montserrat (Corporate Sharp)' },
  { value: "'Playfair Display', serif", label: 'Playfair Display (Luxury Editorial)' },
  { value: "'Merriweather', serif", label: 'Merriweather (Classic Book Serif)' },
  { value: "'Oswald', sans-serif", label: 'Oswald (Industrial High-Impact)' },
  { value: 'ui-monospace, monospace', label: 'Monospace (Technical / Calibrated)' },
];

export const COLOR_SWATCH_PRESETS = [
  { label: 'White', color: '#FFFFFF' },
  { label: 'PrintBazar Yellow', color: '#F4C41C' },
  { label: 'Light Slate', color: '#E2E8F0' },
  { label: 'Jet Black', color: '#000000' },
  { label: 'Flame Orange', color: '#F97316' },
  { label: 'Sky Blue', color: '#38BDF8' },
  { label: 'Emerald Green', color: '#10B981' },
  { label: 'Coral Rose', color: '#F43F5E' },
];

export const SITE_SETTINGS_STORAGE_KEY = 'pb2_site_settings';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  heroImageUrl: '/images/home/hero-products.jpg',
  heroMobileImageUrl: '/images/home/hero-products.jpg',
  heroAltText: 'Print Bazzar Commercial Products',
  heroBadgeText: 'QUALITY GUARANTEED',
  heroTitle: 'Custom Printing Made',
  heroHighlightText: 'Simple & Fast',
  heroTitleSuffix: '',
  heroDescription:
    'Custom printing for business cards, boxes, banners, and marketing. Fast delivery and best prices.',
  heroPrimaryBtnText: 'Customize & Order',
  heroPrimaryBtnHref: '/products/premium-visiting-cards',
  heroSecondaryBtnText: 'View Products',
  heroSecondaryBtnHref: '/products',
  heroBannerLinkHref: '/products',
  showHeroTextOverlay: false,
  showHeroBadge: true,
  showHeroHeading: true,
  showHeroDescription: true,
  showHeroPrimaryBtn: true,
  showHeroSecondaryBtn: true,
  showHeroTrustPillars: true,
  heroAutoSlide: true,
  heroSlideIntervalSeconds: 5,
  heroStartingPrice: '₹199',
  heroStartingSubtitle: 'Visiting Cards (100 pcs)',
  heroSlaTitle: '24-48h',
  heroSlaSubtitle: 'Fast Production',
  heroImages: [
    {
      id: 'hero-default-1',
      imageUrl: '/images/home/hero-products.jpg',
      altText: 'Print Bazzar Commercial Products',
      badgeText: 'CALIBRATED TO ISO 12647',
      isActive: true,
      mobileImageUrl: '/images/home/hero-products.jpg',
    },
  ],
  marqueeItems: [
    {
      id: 'shipping',
      text: 'Free Shipping on Orders Over ₹999',
      icon: 'truck',
      isActive: true,
    },
    {
      id: 'guarantee',
      text: 'High Quality Print Guarantee',
      icon: 'shield',
      isActive: true,
    },
    {
      id: 'turnaround',
      text: 'Fast Turnaround (3-5 Business Days)',
      icon: 'clock',
      isActive: true,
    },
  ],
  mobileBannerMode: 'separate',
  homeVisibleCategorySlugs: [
    'visiting-cards',
    'business-cards',
    'packaging',
    'signs-banners',
    'marketing-materials',
  ],
  ourClientsEnabled: true,
  clientLogos: [],
  siteLogoUrl: '/brand-logo.png',
  siteLogoDarkUrl: '/brand-logo-white.png',
  siteName: 'Print Bazzar',
  showHeaderSearch: true,
  showHeaderWishlist: true,
  showHeaderCart: true,
  showHeaderCategories: true,
  headerCatalogueText: 'Full Catalogue',
  showHeaderSupport: true,
  headerSupportPhone: '+91 98765 43210',
  headerSupportLabel: 'Customer Support',
  footerTagline: 'Custom Printing Services',
  footerTrustTitle: 'Trust & Security Focused',
  footerTrustDescription: 'Your security is encrypted in every transaction. We use advanced protection to keep your payments safe.',
  footerCopyright: '© 2026 Print Bazzar. All rights reserved.',
  showFooterPayments: true,
  footerColumns: [
    {
      id: 'col-company',
      title: 'Our Company',
      links: [
        { id: 'l-home', label: 'Home', href: '/' },
        { id: 'l-about', label: 'About Us', href: '/about' },
        { id: 'l-contact', label: 'Contact Us', href: '/contact' },
      ],
    },
    {
      id: 'col-support',
      title: 'Support',
      links: [
        { id: 'l-account', label: 'My Account', href: '/account' },
        { id: 'l-track', label: 'Track Order', href: '/tracking' },
        { id: 'l-faq', label: 'FAQs', href: '/faqs' },
      ],
    },
    {
      id: 'col-important',
      title: 'Important Links',
      links: [
        { id: 'l-privacy', label: 'Privacy Policy', href: '/privacy-policy' },
        { id: 'l-terms', label: 'Terms & Conditions', href: '/terms' },
        { id: 'l-shipping', label: 'Shipping & Delivery Policy', href: '/shipping-policy' },
        { id: 'l-blog', label: 'Blogs', href: '/blog' },
      ],
    },
    {
      id: 'col-helpful',
      title: 'Helpful',
      links: [
        { id: 'l-return', label: 'Return Policy', href: '/return-policy' },
        { id: 'l-products', label: 'All Products', href: '/products' },
      ],
    },
  ],
  contactPhone: '+91 98765 43210',
  contactEmail: 'support@printbazaar.com',
  contactWhatsapp: '',
  contactAddress: '',
  contactHours: 'Mon–Sat, 9:00 AM – 7:00 PM',
  socialLinks: {
    facebook: 'https://facebook.com',
    instagram: 'https://instagram.com',
    youtube: 'https://youtube.com',
    linkedin: 'https://linkedin.com',
    twitter: '',
    pinterest: '',
  },
  watchAndBuyEnabled: true,
  watchAndBuyHeading: 'Loved by 75,000+ Indian brands',
};

function isLegacyDeadUploadPath(url?: string | null): boolean {
  if (!url || !url.trim()) return false;
  const trimmed = url.trim();
  return trimmed.startsWith('/uploads/') || trimmed.startsWith('uploads/');
}

export function resolveSiteAssetUrl(url?: string | null): string {
  if (!url || !url.trim() || isLegacyDeadUploadPath(url)) {
    return '/images/home/hero-products.jpg';
  }
  const trimmed = url.trim();
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }
  return resolveImageUrl(trimmed) || '/images/home/hero-products.jpg';
}

function sanitizeCachedSettings(parsed: Partial<SiteSettings>): SiteSettings {
  const cleanHeroUrl =
    !parsed.heroImageUrl || isLegacyDeadUploadPath(parsed.heroImageUrl)
      ? DEFAULT_SITE_SETTINGS.heroImageUrl
      : parsed.heroImageUrl;
  const cleanMobileUrl =
    parsed.heroMobileImageUrl && !isLegacyDeadUploadPath(parsed.heroMobileImageUrl)
      ? parsed.heroMobileImageUrl
      : '';
  const cleanSlides = Array.isArray(parsed.heroImages)
    ? parsed.heroImages
        .filter((s) => s && s.imageUrl && !isLegacyDeadUploadPath(s.imageUrl))
        .map((s) => ({
          ...s,
          mobileImageUrl:
            s.mobileImageUrl && !isLegacyDeadUploadPath(s.mobileImageUrl)
              ? s.mobileImageUrl
              : undefined,
        }))
    : [];
  const cleanClientLogos = Array.isArray(parsed.clientLogos)
    ? parsed.clientLogos.filter((c) => c && c.imageUrl && !isLegacyDeadUploadPath(c.imageUrl))
    : DEFAULT_SITE_SETTINGS.clientLogos;

  return {
    ...DEFAULT_SITE_SETTINGS,
    ...parsed,
    heroImageUrl: cleanHeroUrl,
    heroMobileImageUrl: cleanMobileUrl,
    siteLogoUrl:
      !parsed.siteLogoUrl || isLegacyDeadUploadPath(parsed.siteLogoUrl)
        ? DEFAULT_SITE_SETTINGS.siteLogoUrl
        : parsed.siteLogoUrl,
    siteLogoDarkUrl:
      !parsed.siteLogoDarkUrl || isLegacyDeadUploadPath(parsed.siteLogoDarkUrl)
        ? DEFAULT_SITE_SETTINGS.siteLogoDarkUrl
        : parsed.siteLogoDarkUrl,
    heroImages: cleanSlides.length > 0 ? cleanSlides : DEFAULT_SITE_SETTINGS.heroImages,
    marqueeItems: Array.isArray(parsed.marqueeItems)
      ? parsed.marqueeItems
      : DEFAULT_SITE_SETTINGS.marqueeItems,
    homeVisibleCategorySlugs: Array.isArray(parsed.homeVisibleCategorySlugs)
      ? parsed.homeVisibleCategorySlugs
      : DEFAULT_SITE_SETTINGS.homeVisibleCategorySlugs,
    ourClientsEnabled:
      typeof parsed.ourClientsEnabled === 'boolean'
        ? parsed.ourClientsEnabled
        : DEFAULT_SITE_SETTINGS.ourClientsEnabled,
    clientLogos: cleanClientLogos,
    footerColumns: Array.isArray(parsed.footerColumns)
      ? parsed.footerColumns
      : DEFAULT_SITE_SETTINGS.footerColumns,
    socialLinks:
      parsed.socialLinks && typeof parsed.socialLinks === 'object'
        ? { ...DEFAULT_SITE_SETTINGS.socialLinks, ...parsed.socialLinks }
        : DEFAULT_SITE_SETTINGS.socialLinks,
  };
}

export function getCachedSiteSettings(): SiteSettings {
  if (typeof window === 'undefined') {
    return DEFAULT_SITE_SETTINGS;
  }
  try {
    const raw = localStorage.getItem(SITE_SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return sanitizeCachedSettings(parsed);
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_SITE_SETTINGS;
}

export async function saveSiteSettings(
  nextSettings: SiteSettings
): Promise<SiteSettings> {
  const payload: SiteSettings = {
    ...DEFAULT_SITE_SETTINGS,
    ...nextSettings,
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    localStorage.setItem(SITE_SETTINGS_STORAGE_KEY, JSON.stringify(payload));
    window.dispatchEvent(new Event('site-settings-updated'));
  }

  try {
    const savedFromApi = await api.adminUpdateSiteSettings(payload);
    if (savedFromApi && typeof window !== 'undefined') {
      localStorage.setItem(SITE_SETTINGS_STORAGE_KEY, JSON.stringify(savedFromApi));
      window.dispatchEvent(new Event('site-settings-updated'));
      return savedFromApi;
    }
  } catch (err) {
    console.warn('Saved site settings locally; backend sync warning:', err);
  }

  return payload;
}

export function useSiteSettings(initialSettings?: SiteSettings) {
  const [settings, setSettings] = useState<SiteSettings>(() => {
    if (initialSettings) return initialSettings;
    return DEFAULT_SITE_SETTINGS;
  });
  const [isLoaded, setIsLoaded] = useState(false);

  const syncFromStorage = useCallback(() => {
    setSettings(getCachedSiteSettings());
  }, []);

  useEffect(() => {
    // 1. Immediate load from localStorage after client mount
    const local = getCachedSiteSettings();
    setSettings(local);
    setIsLoaded(true);

    // 2. Background sync from backend API
    api
      .getSiteSettings()
      .then((remote) => {
        if (remote && typeof remote === 'object') {
          const localCurrent = getCachedSiteSettings();
          // Only overwrite local if remote is newer or local was never saved
          const remoteTime = remote.updatedAt ? new Date(remote.updatedAt).getTime() : 0;
          const localTime = localCurrent.updatedAt ? new Date(localCurrent.updatedAt).getTime() : 0;
          if (remoteTime >= localTime) {
            const merged: SiteSettings = {
              ...DEFAULT_SITE_SETTINGS,
              ...remote,
              heroImages:
                Array.isArray(remote.heroImages) && remote.heroImages.length > 0
                  ? remote.heroImages
                  : DEFAULT_SITE_SETTINGS.heroImages,
              marqueeItems: Array.isArray(remote.marqueeItems)
                ? remote.marqueeItems
                : DEFAULT_SITE_SETTINGS.marqueeItems,
              homeVisibleCategorySlugs: Array.isArray(remote.homeVisibleCategorySlugs)
                ? remote.homeVisibleCategorySlugs
                : DEFAULT_SITE_SETTINGS.homeVisibleCategorySlugs,
              ourClientsEnabled:
                typeof remote.ourClientsEnabled === 'boolean'
                  ? remote.ourClientsEnabled
                  : DEFAULT_SITE_SETTINGS.ourClientsEnabled,
              clientLogos: Array.isArray(remote.clientLogos)
                ? remote.clientLogos
                : DEFAULT_SITE_SETTINGS.clientLogos,
              footerColumns: Array.isArray(remote.footerColumns)
                ? remote.footerColumns
                : DEFAULT_SITE_SETTINGS.footerColumns,
              socialLinks:
                remote.socialLinks && typeof remote.socialLinks === 'object'
                  ? { ...DEFAULT_SITE_SETTINGS.socialLinks, ...remote.socialLinks }
                  : DEFAULT_SITE_SETTINGS.socialLinks,
            };
            localStorage.setItem(SITE_SETTINGS_STORAGE_KEY, JSON.stringify(merged));
            setSettings(merged);
          }
        }
      })
      .catch(() => {
        // Keep local/default settings if backend endpoint is offline
      });

    window.addEventListener('storage', syncFromStorage);
    window.addEventListener('site-settings-updated', syncFromStorage);
    return () => {
      window.removeEventListener('storage', syncFromStorage);
      window.removeEventListener('site-settings-updated', syncFromStorage);
    };
  }, [syncFromStorage]);

  return { settings, setSettings, isLoaded };
}

