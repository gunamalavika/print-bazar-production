import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { S3StorageService } from '../storage/s3-storage.service';
import * as fs from 'fs';
import * as path from 'path';

export interface SiteMarqueeItemDto {
  id: string;
  text: string;
  icon: 'truck' | 'shield' | 'clock' | 'sparkles' | 'tag' | 'award';
  isActive: boolean;
}

export interface SiteClientLogoDto {
  id: string;
  name: string;
  imageUrl: string;
  row: 1 | 2;
  order: number;
  isActive: boolean;
}

export interface SiteFooterLinkDto {
  id: string;
  label: string;
  href: string;
}

export interface SiteFooterColumnDto {
  id: string;
  title: string;
  links: SiteFooterLinkDto[];
}

export interface SiteSocialLinksDto {
  facebook?: string;
  instagram?: string;
  youtube?: string;
  linkedin?: string;
  twitter?: string;
  pinterest?: string;
}

export interface SiteHeroImageDto {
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

export interface SiteSettingsDto {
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
  heroImages: SiteHeroImageDto[];
  marqueeItems: SiteMarqueeItemDto[];
  homeVisibleCategorySlugs?: string[];
  ourClientsEnabled?: boolean;
  clientLogos?: SiteClientLogoDto[];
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
  footerColumns?: SiteFooterColumnDto[];
  showFooterPayments?: boolean;
  contactPhone?: string;
  contactEmail?: string;
  contactWhatsapp?: string;
  contactAddress?: string;
  contactHours?: string;
  socialLinks?: SiteSocialLinksDto;
  watchAndBuyEnabled?: boolean;
  watchAndBuyHeading?: string;
  updatedAt?: string;
}

const DEFAULT_SITE_SETTINGS: SiteSettingsDto = {
  heroImageUrl: '/images/home/hero-products.jpg',
  heroMobileImageUrl: '',
  heroAltText: 'Print Bazzar Commercial Products',
  heroBadgeText: 'COMMERCIAL PRINTING & PACKAGING OS',
  heroTitle: 'Commercial Print Excellence,',
  heroHighlightText: 'Engineered',
  heroTitleSuffix: 'for Scale.',
  heroDescription:
    'Direct-to-press precision for visiting cards, luxury rigid boxes, roll-up displays, and marketing collateral. Dynamic live quoting, automated pre-flight checks, and ISO 12647 color calibration.',
  heroPrimaryBtnText: 'START CUSTOM CONFIGURATION',
  heroPrimaryBtnHref: '/products/premium-visiting-cards',
  heroSecondaryBtnText: 'EXPLORE 2026 CATALOGUE',
  heroSecondaryBtnHref: '/products',
  heroBannerLinkHref: '/products',
  showHeroTextOverlay: true,
  showHeroBadge: true,
  showHeroHeading: true,
  showHeroDescription: true,
  showHeroPrimaryBtn: true,
  showHeroSecondaryBtn: true,
  showHeroTrustPillars: true,
  heroAutoSlide: true,
  heroSlideIntervalSeconds: 5,
  heroStartingPrice: '₹199',
  heroStartingSubtitle: 'Visiting Cards (100 units)',
  heroSlaTitle: '24-48h',
  heroSlaSubtitle: 'Express Shop Floor Run',
  heroImages: [
    {
      id: 'hero-default-1',
      imageUrl: '/images/home/hero-products.jpg',
      altText: 'Print Bazzar Commercial Products',
      badgeText: 'CALIBRATED TO ISO 12647',
      isActive: true,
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

@Injectable()
export class ProductsService {
  private static readonly SITE_SETTINGS_S3_KEY = 'branding/site-settings.json';

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly s3Storage?: S3StorageService,
  ) {}

  private async resolveSafeAssetUrl(
    rawUrl?: string | null,
    folder: 'products' | 'categories' | 'branding' = 'products',
  ): Promise<string | null> {
    if (!rawUrl || !rawUrl.trim()) return null;
    const trimmed = rawUrl.trim();
    if (!trimmed.startsWith('/uploads/') && !trimmed.startsWith('uploads/')) {
      return trimmed;
    }
    if (!this.s3Storage) {
      return null;
    }
    return this.s3Storage.resolveLegacyUploadReference(trimmed, folder);
  }

  private async sanitizeProductRecord<T extends { images?: any[]; category?: any; banner?: any; howToOrderConfig?: any }>(
    product: T,
  ): Promise<T> {
    if (!product) return product;
    const sanitizedImages = Array.isArray(product.images)
      ? (
          await Promise.all(
            product.images.map(async (img) => {
              const safeUrl = await this.resolveSafeAssetUrl(img?.url, 'products');
              return safeUrl ? { ...img, url: safeUrl } : null;
            }),
          )
        ).filter(Boolean)
      : product.images;

    const sanitizedCategory = product.category
      ? {
          ...product.category,
          image: await this.resolveSafeAssetUrl(product.category.image, 'categories'),
        }
      : product.category;

    const sanitizedBanner = product.banner
      ? {
          ...product.banner,
          desktopImageUrl: await this.resolveSafeAssetUrl(product.banner.desktopImageUrl, 'branding'),
          mobileImageUrl: await this.resolveSafeAssetUrl(product.banner.mobileImageUrl, 'branding'),
        }
      : product.banner;

    const sanitizedHowToOrder = product.howToOrderConfig
      ? {
          ...product.howToOrderConfig,
          thumbnailUrl: await this.resolveSafeAssetUrl(product.howToOrderConfig.thumbnailUrl, 'products'),
        }
      : product.howToOrderConfig;

    return {
      ...product,
      images: sanitizedImages,
      category: sanitizedCategory,
      banner: sanitizedBanner,
      howToOrderConfig: sanitizedHowToOrder,
    };
  }

  async listProducts(categoryId?: string, search?: string, isFeatured?: boolean) {
    let categoryCondition: any = undefined;
    if (categoryId) {
      categoryCondition = { categoryId };
    }

    const where: any = {
      isActive: true,
      status: 'PUBLISHED',
      ...(isFeatured !== undefined ? { isFeatured } : {}),
      ...(categoryCondition || {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
              { tags: { has: search } },
            ],
          }
        : {}),
    };

    const queryProducts = () =>
      this.prisma.product.findMany({
        where,
        include: {
          category: {
            include: {
              parent: {
                select: { id: true, name: true, slug: true },
              },
            },
          },
          images: {
            orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
          },
          optionGroups: {
            where: { isActive: true, isCustomerVisible: true },
            include: {
              options: {
                where: { isActive: true },
                orderBy: { sortOrder: 'asc' },
              },
            },
            orderBy: { sortOrder: 'asc' },
          },
          configurationRules: {
            where: { isActive: true },
            orderBy: { createdAt: 'asc' },
          },
          pricingMatrices: {
            orderBy: { minQty: 'asc' },
          },
          pricingSource: true,
        },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      });

    let products: any[];
    try {
      products = await queryProducts();
    } catch (err: any) {
      if (err?.message?.includes('keyPoints') || err?.message?.includes('designGuidelines') || err?.message?.includes('column')) {
        await this.prisma.$executeRawUnsafe(
          'ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "keyPoints" text[] DEFAULT ARRAY[]::text[];'
        );
        await this.prisma.$executeRawUnsafe(
          'ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "designGuidelines" text;'
        );
        products = await queryProducts();
      } else {
        throw err;
      }
    }
    return Promise.all(products.map((p) => this.sanitizeProductRecord(p)));
  }

  async getProductBySlug(slugOrId: string) {
    const normalized = (slugOrId || '').toLowerCase().trim();
    const aliasMap: Record<string, string> = {
      'business-cards': 'seed-premium-business-cards',
      'premium-visiting-cards': 'seed-premium-business-cards',
      'visiting-cards': 'seed-premium-business-cards',
      'roll-up-luxury-standee': 'luxury-rollup-standee',
      'luxury-standee': 'luxury-rollup-standee',
      'rigid-box': 'custom-rigid-box',
      'rigid-boxes': 'custom-rigid-box',
      'custom-luxury-rigid-box': 'custom-rigid-box',
      'custom-packaging': 'custom-rigid-box',
    };
    const targetSlug = aliasMap[normalized] || normalized;

    const queryProduct = () =>
      this.prisma.product.findFirst({
        where: {
          OR: [
            { slug: targetSlug, status: 'PUBLISHED', isActive: true },
            { slug: normalized, status: 'PUBLISHED', isActive: true },
            { id: slugOrId, isActive: true },
          ],
        },
        include: {
          category: {
            include: {
              parent: {
                select: { id: true, name: true, slug: true },
              },
            },
          },
          images: {
            orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
          },
          optionGroups: {
            where: { isActive: true },
            include: {
              options: {
                where: { isActive: true },
                orderBy: { sortOrder: 'asc' },
              },
            },
            orderBy: { sortOrder: 'asc' },
          },
          configurationRules: {
            where: { isActive: true },
            orderBy: { createdAt: 'asc' },
          },
          pricingMatrices: {
            orderBy: { minQty: 'asc' },
          },
          additionalPricings: {
            orderBy: [{ minQty: 'asc' }, { groupCode: 'asc' }, { optionValue: 'asc' }],
          },
          personalizationTemplate: {
            include: {
              fields: {
                orderBy: { sortOrder: 'asc' },
              },
            },
          },
          pricingSource: true,
          banner: true,
        },
      });

    let product;
    try {
      product = await queryProduct();
    } catch (err: any) {
      if (err?.message?.includes('keyPoints') || err?.message?.includes('column')) {
        await this.prisma.$executeRawUnsafe(
          'ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "keyPoints" text[] DEFAULT ARRAY[]::text[];'
        );
        product = await queryProduct();
      } else {
        throw err;
      }
    }

    if (!product) {
      throw new NotFoundException(`Product with slug or ID '${slugOrId}' not found or is currently unavailable`);
    }

    const sanitized = await this.sanitizeProductRecord(product);
    const rawPdfUrl = (sanitized as any).howToOrderConfig?.designGuidelinesPdfUrl ?? null;
    const safePdfUrl = await this.resolveSafeAssetUrl(rawPdfUrl, 'products');

    return {
      ...sanitized,
      designGuidelinesPdfUrl: safePdfUrl,
      designGuidelinesPdfName: safePdfUrl
        ? (sanitized as any).howToOrderConfig?.designGuidelinesPdfName ?? null
        : null,
    };
  }

  async listCategories() {
    const categories = await this.prisma.productCategory.findMany({
      where: { isActive: true },
      include: {
        banner: true,
        _count: {
          select: {
            products: {
              where: { status: 'PUBLISHED', isActive: true },
            },
          },
        },
      },
      orderBy: [{ sortOrder: 'asc' }],
    });
    return Promise.all(
      categories.map(async (cat) => ({
        ...cat,
        image: await this.resolveSafeAssetUrl(cat.image, 'categories'),
        banner: cat.banner
          ? {
              ...cat.banner,
              desktopImageUrl: await this.resolveSafeAssetUrl(cat.banner.desktopImageUrl, 'branding'),
              mobileImageUrl: await this.resolveSafeAssetUrl(cat.banner.mobileImageUrl, 'branding'),
            }
          : cat.banner,
      })),
    );
  }

  // ==========================================
  // DEDICATED CATEGORY & PRODUCT BANNERS (Prisma Synchronized)
  // ==========================================

  async listCategoryBanners() {
    const banners = await this.prisma.categoryBanner.findMany({
      include: {
        category: {
          select: { id: true, name: true, slug: true, isActive: true },
        },
      },
      orderBy: [{ category: { sortOrder: 'asc' } }],
    });
    return Promise.all(
      banners.map(async (b) => ({
        ...b,
        desktopImageUrl: await this.resolveSafeAssetUrl(b.desktopImageUrl, 'branding'),
        mobileImageUrl: await this.resolveSafeAssetUrl(b.mobileImageUrl, 'branding'),
      })),
    );
  }

  async upsertCategoryBanner(
    categoryId: string,
    dto: { desktopImageUrl?: string | null; mobileImageUrl?: string | null; isEnabled?: boolean },
  ) {
    const category = await this.prisma.productCategory.findUnique({ where: { id: categoryId } });
    if (!category) {
      throw new NotFoundException(`Category '${categoryId}' not found`);
    }
    const existing = await this.prisma.categoryBanner.findUnique({ where: { categoryId } });
    const saved = await this.prisma.categoryBanner.upsert({
      where: { categoryId },
      create: {
        categoryId,
        desktopImageUrl: dto.desktopImageUrl ?? null,
        mobileImageUrl: dto.mobileImageUrl ?? null,
        isEnabled: dto.isEnabled ?? true,
      },
      update: {
        ...(dto.desktopImageUrl !== undefined ? { desktopImageUrl: dto.desktopImageUrl } : {}),
        ...(dto.mobileImageUrl !== undefined ? { mobileImageUrl: dto.mobileImageUrl } : {}),
        ...(dto.isEnabled !== undefined ? { isEnabled: dto.isEnabled } : {}),
      },
      include: {
        category: {
          select: { id: true, name: true, slug: true, isActive: true },
        },
      },
    });
    if (existing && this.s3Storage) {
      if (dto.desktopImageUrl !== undefined && existing.desktopImageUrl && dto.desktopImageUrl !== existing.desktopImageUrl) {
        await this.s3Storage.deleteIfManagedS3Reference(existing.desktopImageUrl);
      }
      if (dto.mobileImageUrl !== undefined && existing.mobileImageUrl && dto.mobileImageUrl !== existing.mobileImageUrl) {
        await this.s3Storage.deleteIfManagedS3Reference(existing.mobileImageUrl);
      }
    }
    return saved;
  }

  async deleteCategoryBanner(categoryId: string) {
    const existing = await this.prisma.categoryBanner.findUnique({ where: { categoryId } });
    if (!existing) return { deleted: false };
    await this.prisma.categoryBanner.delete({ where: { categoryId } });
    if (this.s3Storage) {
      await this.s3Storage.deleteIfManagedS3Reference(existing.desktopImageUrl);
      await this.s3Storage.deleteIfManagedS3Reference(existing.mobileImageUrl);
    }
    return { deleted: true, categoryId };
  }

  async listProductBanners() {
    const banners = await this.prisma.productBanner.findMany({
      include: {
        product: {
          select: { id: true, name: true, slug: true, sku: true, isActive: true },
        },
      },
      orderBy: [{ updatedAt: 'desc' }],
    });
    return Promise.all(
      banners.map(async (b) => ({
        ...b,
        desktopImageUrl: await this.resolveSafeAssetUrl(b.desktopImageUrl, 'branding'),
        mobileImageUrl: await this.resolveSafeAssetUrl(b.mobileImageUrl, 'branding'),
      })),
    );
  }

  async upsertProductBanner(
    productId: string,
    dto: { desktopImageUrl?: string | null; mobileImageUrl?: string | null; isEnabled?: boolean },
  ) {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
      throw new NotFoundException(`Product '${productId}' not found`);
    }
    const existing = await this.prisma.productBanner.findUnique({ where: { productId } });
    const saved = await this.prisma.productBanner.upsert({
      where: { productId },
      create: {
        productId,
        desktopImageUrl: dto.desktopImageUrl ?? null,
        mobileImageUrl: dto.mobileImageUrl ?? null,
        isEnabled: dto.isEnabled ?? true,
      },
      update: {
        ...(dto.desktopImageUrl !== undefined ? { desktopImageUrl: dto.desktopImageUrl } : {}),
        ...(dto.mobileImageUrl !== undefined ? { mobileImageUrl: dto.mobileImageUrl } : {}),
        ...(dto.isEnabled !== undefined ? { isEnabled: dto.isEnabled } : {}),
      },
      include: {
        product: {
          select: { id: true, name: true, slug: true, sku: true, isActive: true },
        },
      },
    });
    if (existing && this.s3Storage) {
      if (dto.desktopImageUrl !== undefined && existing.desktopImageUrl && dto.desktopImageUrl !== existing.desktopImageUrl) {
        await this.s3Storage.deleteIfManagedS3Reference(existing.desktopImageUrl);
      }
      if (dto.mobileImageUrl !== undefined && existing.mobileImageUrl && dto.mobileImageUrl !== existing.mobileImageUrl) {
        await this.s3Storage.deleteIfManagedS3Reference(existing.mobileImageUrl);
      }
    }
    return saved;
  }

  async deleteProductBanner(productId: string) {
    const existing = await this.prisma.productBanner.findUnique({ where: { productId } });
    if (!existing) return { deleted: false };
    await this.prisma.productBanner.delete({ where: { productId } });
    if (this.s3Storage) {
      await this.s3Storage.deleteIfManagedS3Reference(existing.desktopImageUrl);
      await this.s3Storage.deleteIfManagedS3Reference(existing.mobileImageUrl);
    }
    return { deleted: true, productId };
  }

  private getSiteSettingsFilePath(): string {
    const uploadDir = path.join(process.cwd(), 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    return path.join(uploadDir, 'site-settings.json');
  }

  private async sanitizeSiteSettingsPayload(parsed: Partial<SiteSettingsDto>): Promise<SiteSettingsDto> {
    const merged: SiteSettingsDto = {
      ...DEFAULT_SITE_SETTINGS,
      ...parsed,
      heroImages: Array.isArray(parsed.heroImages) && parsed.heroImages.length > 0
        ? parsed.heroImages
        : DEFAULT_SITE_SETTINGS.heroImages,
      marqueeItems: Array.isArray(parsed.marqueeItems)
        ? parsed.marqueeItems
        : DEFAULT_SITE_SETTINGS.marqueeItems,
      ourClientsEnabled:
        typeof parsed.ourClientsEnabled === 'boolean'
          ? parsed.ourClientsEnabled
          : DEFAULT_SITE_SETTINGS.ourClientsEnabled,
      clientLogos: Array.isArray(parsed.clientLogos)
        ? parsed.clientLogos
        : DEFAULT_SITE_SETTINGS.clientLogos,
      footerColumns: Array.isArray(parsed.footerColumns)
        ? parsed.footerColumns
        : DEFAULT_SITE_SETTINGS.footerColumns,
      socialLinks:
        parsed.socialLinks && typeof parsed.socialLinks === 'object'
          ? { ...DEFAULT_SITE_SETTINGS.socialLinks, ...parsed.socialLinks }
          : DEFAULT_SITE_SETTINGS.socialLinks,
    };

    const safeHeroUrl = await this.resolveSafeAssetUrl(merged.heroImageUrl, 'branding');
    const safeHeroMobileUrl = await this.resolveSafeAssetUrl(merged.heroMobileImageUrl, 'branding');
    const safeLogoUrl = await this.resolveSafeAssetUrl(merged.siteLogoUrl, 'branding');
    const safeLogoDarkUrl = await this.resolveSafeAssetUrl(merged.siteLogoDarkUrl, 'branding');

    const sanitizedSlides = (
      await Promise.all(
        (merged.heroImages || []).map(async (slide) => {
          const safeDesktop = await this.resolveSafeAssetUrl(slide?.imageUrl, 'branding');
          if (!safeDesktop) return null;
          const safeMobile = await this.resolveSafeAssetUrl(slide?.mobileImageUrl, 'branding');
          return {
            ...slide,
            imageUrl: safeDesktop,
            ...(safeMobile ? { mobileImageUrl: safeMobile } : { mobileImageUrl: undefined }),
          };
        }),
      )
    ).filter(Boolean) as SiteHeroImageDto[];

    const sanitizedClients = (
      await Promise.all(
        (merged.clientLogos || []).map(async (logo) => {
          const safeImg = await this.resolveSafeAssetUrl(logo?.imageUrl, 'branding');
          return safeImg ? { ...logo, imageUrl: safeImg } : null;
        }),
      )
    ).filter(Boolean) as SiteClientLogoDto[];

    return {
      ...merged,
      heroImageUrl: safeHeroUrl || DEFAULT_SITE_SETTINGS.heroImageUrl,
      heroMobileImageUrl: safeHeroMobileUrl || '',
      siteLogoUrl: safeLogoUrl || DEFAULT_SITE_SETTINGS.siteLogoUrl,
      siteLogoDarkUrl: safeLogoDarkUrl || DEFAULT_SITE_SETTINGS.siteLogoDarkUrl,
      heroImages: sanitizedSlides.length > 0 ? sanitizedSlides : DEFAULT_SITE_SETTINGS.heroImages,
      clientLogos: sanitizedClients,
    };
  }

  private collectManagedAssetRefs(settings: Partial<SiteSettingsDto>): string[] {
    const refs = new Set<string>();
    const add = (val?: string | null) => {
      if (val && typeof val === 'string' && val.trim()) refs.add(val.trim());
    };
    add(settings.heroImageUrl);
    add(settings.heroMobileImageUrl);
    add(settings.siteLogoUrl);
    add(settings.siteLogoDarkUrl);
    for (const slide of settings.heroImages || []) {
      add(slide?.imageUrl);
      add(slide?.mobileImageUrl);
    }
    for (const client of settings.clientLogos || []) {
      add(client?.imageUrl);
    }
    return Array.from(refs);
  }

  async getSiteSettings(): Promise<SiteSettingsDto> {
    if (this.s3Storage) {
      try {
        const s3Settings = await this.s3Storage.getJsonObject<Partial<SiteSettingsDto>>(
          ProductsService.SITE_SETTINGS_S3_KEY,
        );
        if (s3Settings) {
          return this.sanitizeSiteSettingsPayload(s3Settings);
        }
      } catch {
        // Fall through cleanly if S3 site settings object is absent or inaccessible
      }
    }

    try {
      const legacyFilePath = path.join(process.cwd(), 'uploads', 'site-settings.json');
      if (fs.existsSync(legacyFilePath)) {
        const raw = fs.readFileSync(legacyFilePath, 'utf-8');
        const parsed = JSON.parse(raw);
        return this.sanitizeSiteSettingsPayload(parsed);
      }
    } catch {
      // Fallback to defaults on read/parse error
    }
    return DEFAULT_SITE_SETTINGS;
  }

  async updateSiteSettings(dto: Partial<SiteSettingsDto>): Promise<SiteSettingsDto> {
    const current = await this.getSiteSettings();
    const rawUpdated: SiteSettingsDto = {
      ...current,
      ...dto,
      heroImageUrl: dto.heroImageUrl ?? current.heroImageUrl,
      heroMobileImageUrl: dto.heroMobileImageUrl ?? current.heroMobileImageUrl,
      heroAltText: dto.heroAltText ?? current.heroAltText,
      heroBadgeText: dto.heroBadgeText ?? current.heroBadgeText,
      heroStartingPrice: dto.heroStartingPrice ?? current.heroStartingPrice,
      heroStartingSubtitle: dto.heroStartingSubtitle ?? current.heroStartingSubtitle,
      heroSlaTitle: dto.heroSlaTitle ?? current.heroSlaTitle,
      heroSlaSubtitle: dto.heroSlaSubtitle ?? current.heroSlaSubtitle,
      hideHeroTextOnMobile: dto.hideHeroTextOnMobile ?? current.hideHeroTextOnMobile,
      mobileBannerMode: dto.mobileBannerMode ?? current.mobileBannerMode,
      heroImages: Array.isArray(dto.heroImages) ? dto.heroImages : current.heroImages,
      marqueeItems: Array.isArray(dto.marqueeItems) ? dto.marqueeItems : current.marqueeItems,
      homeVisibleCategorySlugs: Array.isArray(dto.homeVisibleCategorySlugs)
        ? dto.homeVisibleCategorySlugs
        : current.homeVisibleCategorySlugs,
      ourClientsEnabled:
        typeof dto.ourClientsEnabled === 'boolean'
          ? dto.ourClientsEnabled
          : current.ourClientsEnabled,
      clientLogos: Array.isArray(dto.clientLogos)
        ? dto.clientLogos
        : current.clientLogos,
      footerColumns: Array.isArray(dto.footerColumns)
        ? dto.footerColumns
        : current.footerColumns,
      socialLinks:
        dto.socialLinks && typeof dto.socialLinks === 'object'
          ? { ...(current.socialLinks || {}), ...dto.socialLinks }
          : current.socialLinks,
      updatedAt: new Date().toISOString(),
    };

    const updated = await this.sanitizeSiteSettingsPayload(rawUpdated);

    if (this.s3Storage) {
      await this.s3Storage.putJsonObject(ProductsService.SITE_SETTINGS_S3_KEY, updated);

      // Clean up orphaned S3 branding objects removed/replaced by this update
      const prevRefs = this.collectManagedAssetRefs(current);
      const nextRefs = new Set(this.collectManagedAssetRefs(updated));
      for (const oldRef of prevRefs) {
        if (!nextRefs.has(oldRef)) {
          await this.s3Storage.deleteIfManagedS3Reference(oldRef);
        }
      }
    } else {
      const filePath = this.getSiteSettingsFilePath();
      fs.writeFileSync(filePath, JSON.stringify(updated, null, 2), 'utf-8');
    }

    return updated;
  }
}
