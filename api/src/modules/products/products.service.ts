import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common';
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
  clientLogos: [
    { id: 'client-1', name: 'Apex Corp', imageUrl: '/images/clients/client-01.svg', row: 1, order: 0, isActive: true },
    { id: 'client-2', name: 'IndianOil', imageUrl: '/images/clients/client-02.svg', row: 1, order: 1, isActive: true },
    { id: 'client-3', name: 'J.J. College', imageUrl: '/images/clients/client-03.svg', row: 1, order: 2, isActive: true },
    { id: 'client-4', name: 'Lions Club', imageUrl: '/images/clients/client-04.svg', row: 1, order: 3, isActive: true },
    { id: 'client-5', name: 'Jeyam Builders', imageUrl: '/images/clients/client-05.svg', row: 1, order: 4, isActive: true },
    { id: 'client-6', name: 'Royal Kitchen', imageUrl: '/images/clients/client-06.svg', row: 1, order: 5, isActive: true },
    { id: 'client-7', name: 'Bharat Energy', imageUrl: '/images/clients/client-07.svg', row: 1, order: 6, isActive: true },
    { id: 'client-8', name: 'Amman Steel', imageUrl: '/images/clients/client-08.svg', row: 1, order: 7, isActive: true },
    { id: 'client-9', name: 'BlueWave Tech', imageUrl: '/images/clients/client-09.svg', row: 1, order: 8, isActive: true },
    { id: 'client-10', name: 'Sumangali Silks', imageUrl: '/images/clients/client-10.svg', row: 2, order: 0, isActive: true },
    { id: 'client-11', name: 'Lisha Foods', imageUrl: '/images/clients/client-11.svg', row: 2, order: 1, isActive: true },
    { id: 'client-12', name: 'Ibaco Creamery', imageUrl: '/images/clients/client-12.svg', row: 2, order: 2, isActive: true },
    { id: 'client-13', name: 'Rotary Club', imageUrl: '/images/clients/client-13.svg', row: 2, order: 3, isActive: true },
    { id: 'client-14', name: 'Sangeetha Foods', imageUrl: '/images/clients/client-14.svg', row: 2, order: 4, isActive: true },
    { id: 'client-15', name: 'Sarathas', imageUrl: '/images/clients/client-15.svg', row: 2, order: 5, isActive: true },
    { id: 'client-16', name: 'Majestic Group', imageUrl: '/images/clients/client-16.svg', row: 2, order: 6, isActive: true },
    { id: 'client-17', name: 'SRM Institute', imageUrl: '/images/clients/client-17.svg', row: 2, order: 7, isActive: true },
    { id: 'client-18', name: 'Vijaya Dairy', imageUrl: '/images/clients/client-18.svg', row: 2, order: 8, isActive: true },
  ],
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
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly s3Storage?: S3StorageService,
  ) {}

  private async sanitizeProductMedia<T extends Record<string, any>>(product: T): Promise<T> {
    if (!this.s3Storage || !product) return product;
    const resolve = (u: string | null | undefined, folder: 'products' | 'categories' | 'branding' = 'products') =>
      this.s3Storage!.resolveLegacyUploadReference(u, folder);

    const out: any = { ...product };
    if (Array.isArray(product.images)) {
      const sanitizedImgs = [];
      for (const img of product.images) {
        const resolvedUrl = await resolve(img.url, 'products');
        if (resolvedUrl) {
          sanitizedImgs.push({ ...img, url: resolvedUrl });
        }
      }
      out.images = sanitizedImgs;
    }
    if (product.category) {
      out.category = {
        ...product.category,
        ...(product.category.image !== undefined
          ? { image: await resolve(product.category.image, 'categories') }
          : {}),
      };
    }
    if (product.banner) {
      out.banner = {
        ...product.banner,
        desktopImageUrl: await resolve(product.banner.desktopImageUrl, 'products'),
        mobileImageUrl: await resolve(product.banner.mobileImageUrl, 'products'),
      };
    }
    if (product.howToOrderConfig && typeof product.howToOrderConfig === 'object') {
      const cfg = { ...product.howToOrderConfig };
      if (cfg.thumbnailUrl !== undefined) {
        cfg.thumbnailUrl = await resolve(cfg.thumbnailUrl, 'products');
      }
      if (cfg.designGuidelinesPdfUrl !== undefined) {
        cfg.designGuidelinesPdfUrl = await resolve(cfg.designGuidelinesPdfUrl, 'products');
      }
      out.howToOrderConfig = cfg;
    }
    return out as T;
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
          badge: {
            select: { id: true, name: true, backgroundColor: true, textColor: true, isActive: true },
          },
        },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      });

    try {
      const items = await queryProducts();
      return await Promise.all(items.map((p) => this.sanitizeProductMedia(p)));
    } catch (err: any) {
      if (err?.message?.includes('keyPoints') || err?.message?.includes('designGuidelines') || err?.message?.includes('column')) {
        await this.prisma.$executeRawUnsafe(
          'ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "keyPoints" text[] DEFAULT ARRAY[]::text[];'
        );
        await this.prisma.$executeRawUnsafe(
          'ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "designGuidelines" text;'
        );
        const items = await queryProducts();
        return await Promise.all(items.map((p) => this.sanitizeProductMedia(p)));
      }
      throw err;
    }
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
          banner: true,
          badge: {
            select: { id: true, name: true, backgroundColor: true, textColor: true, isActive: true },
          },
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

    const sanitized = await this.sanitizeProductMedia(product);
    return {
      ...sanitized,
      designGuidelinesPdfUrl: (sanitized as any).howToOrderConfig?.designGuidelinesPdfUrl ?? null,
      designGuidelinesPdfName: (sanitized as any).howToOrderConfig?.designGuidelinesPdfName ?? null,
    };
  }

  async listCategories() {
    return this.prisma.productCategory.findMany({
      where: { isActive: true },
      include: {
        banner: true,
        parent: {
          select: { id: true, name: true, slug: true, isActive: true },
        },
        children: {
          where: { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
          select: {
            id: true,
            name: true,
            slug: true,
            description: true,
            image: true,
            sortOrder: true,
          },
        },
        _count: {
          select: {
            products: {
              where: { status: 'PUBLISHED', isActive: true },
            },
          },
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
  }

  // ==========================================
  // DEDICATED CATEGORY & PRODUCT BANNERS (Prisma Synchronized)
  // ==========================================

  async listCategoryBanners() {
    return this.prisma.categoryBanner.findMany({
      include: {
        category: {
          select: { id: true, name: true, slug: true, isActive: true },
        },
      },
      orderBy: [{ category: { sortOrder: 'asc' } }],
    });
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
    return this.prisma.productBanner.findMany({
      include: {
        product: {
          select: { id: true, name: true, slug: true, sku: true, isActive: true },
        },
      },
      orderBy: [{ updatedAt: 'desc' }],
    });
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

  private collectBrandingRefs(settings: Partial<SiteSettingsDto> | null | undefined): Set<string> {
    const refs = new Set<string>();
    if (!settings) return refs;
    for (const key of ['heroImageUrl', 'heroMobileImageUrl', 'siteLogoUrl', 'siteLogoDarkUrl'] as const) {
      const val = settings[key];
      if (typeof val === 'string' && val.trim()) refs.add(val.trim());
    }
    if (Array.isArray(settings.heroImages)) {
      for (const s of settings.heroImages) {
        if (s?.imageUrl) refs.add(s.imageUrl.trim());
        if (s?.mobileImageUrl) refs.add(s.mobileImageUrl.trim());
      }
    }
    if (Array.isArray(settings.clientLogos)) {
      for (const l of settings.clientLogos) {
        if (l?.imageUrl) refs.add(l.imageUrl.trim());
      }
    }
    return refs;
  }

  async getSiteSettings(): Promise<SiteSettingsDto> {
    try {
      let parsed: any = null;
      if (this.s3Storage) {
        parsed = await this.s3Storage.getJsonObject<SiteSettingsDto>('branding/site-settings.json');
      }
      if (!parsed) {
        const filePath = this.getSiteSettingsFilePath();
        if (fs.existsSync(filePath)) {
          parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        }
      }
      if (parsed) {
        let heroImages: SiteHeroImageDto[] =
          Array.isArray(parsed.heroImages) && parsed.heroImages.length > 0
            ? parsed.heroImages
            : DEFAULT_SITE_SETTINGS.heroImages;

        if (this.s3Storage && Array.isArray(parsed.heroImages)) {
          const sanitizedSlides: SiteHeroImageDto[] = [];
          for (const slide of parsed.heroImages) {
            const imgUrl = await this.s3Storage.resolveLegacyUploadReference(slide?.imageUrl, 'branding');
            if (!imgUrl) continue;
            const mobUrl = slide?.mobileImageUrl
              ? await this.s3Storage.resolveLegacyUploadReference(slide.mobileImageUrl, 'branding')
              : undefined;
            sanitizedSlides.push({
              ...slide,
              imageUrl: imgUrl,
              ...(mobUrl ? { mobileImageUrl: mobUrl } : {}),
            });
          }
          heroImages = sanitizedSlides.length > 0 ? sanitizedSlides : DEFAULT_SITE_SETTINGS.heroImages;
        }

        return {
          ...DEFAULT_SITE_SETTINGS,
          ...parsed,
          heroImages,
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
      }
    } catch {
      // Fallback to defaults on read/parse error
    }
    return DEFAULT_SITE_SETTINGS;
  }

  async updateSiteSettings(dto: Partial<SiteSettingsDto>): Promise<SiteSettingsDto> {
    const previousRaw = this.s3Storage
      ? await this.s3Storage.getJsonObject<SiteSettingsDto>('branding/site-settings.json').catch(() => null)
      : null;
    const current = previousRaw ? { ...DEFAULT_SITE_SETTINGS, ...previousRaw } : await this.getSiteSettings();
    const updated: SiteSettingsDto = {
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

    if (this.s3Storage) {
      await this.s3Storage.putJsonObject('branding/site-settings.json', updated);
      const oldRefs = this.collectBrandingRefs(previousRaw);
      const newRefs = this.collectBrandingRefs(updated);
      for (const oldRef of oldRefs) {
        if (!newRefs.has(oldRef)) {
          await this.s3Storage.deleteIfManagedS3Reference(oldRef);
        }
      }
    } else {
      const filePath = this.getSiteSettingsFilePath();
      fs.writeFileSync(filePath, JSON.stringify(updated, null, 2), 'utf-8');
    }
    return updated;
  }

  async submitAboutEnquiry(dto: { name: string; email: string; category: string; message?: string }) {
    const name = (dto.name || '').trim();
    const email = (dto.email || '').trim().toLowerCase();
    const category = (dto.category || '').trim();
    const message = (dto.message || '').trim();

    if (!name) {
      throw new BadRequestException('Name is required');
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new BadRequestException('A valid email address is required');
    }
    if (!category) {
      throw new BadRequestException('Enquiry category is required');
    }

    const enquiryCode = `ENQ-${Date.now().toString().slice(-6)}`;
    const created = await this.prisma.designEnquiry.create({
      data: {
        enquiryCode,
        customerName: name,
        mobileNumber: 'N/A',
        designType: category,
        designPurpose: 'About Page Enquiry',
        designRequirement: message
          ? `Email: ${email}\n\n${message}`
          : `Email: ${email}\nAbout Page Enquiry (${category})`,
        requestedCompletionDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        status: 'NEW',
      },
    });

    return {
      success: true,
      id: created.id,
      enquiryNumber: created.enquiryCode,
    };
  }

  async submitRequestQuote(dto: {
    name: string;
    phone: string;
    email: string;
    productName: string;
    size?: string;
    material?: string;
    quantity: number;
    instructions?: string;
  }) {
    const name = (dto.name || '').trim();
    const phone = (dto.phone || '').trim();
    const email = (dto.email || '').trim().toLowerCase();
    const productName = (dto.productName || '').trim();
    const qty = Number(dto.quantity);

    if (!name) throw new BadRequestException('Your Name is required');
    if (!phone || phone.length < 7) throw new BadRequestException('A valid Mobile Number is required');
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new BadRequestException('A valid Email address is required');
    }
    if (!productName) throw new BadRequestException('Product Name is required');
    if (!Number.isInteger(qty) || qty <= 0) {
      throw new BadRequestException('Quantity must be a positive integer');
    }

    const details = [
      `Product: ${productName}`,
      dto.size?.trim() ? `Size / Dimension: ${dto.size.trim()}` : null,
      dto.material?.trim() ? `Material Type: ${dto.material.trim()}` : null,
      `Quantity Needed: ${qty}`,
      dto.instructions?.trim() ? `Instructions: ${dto.instructions.trim()}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    const enquiryCode = `QUO-${Date.now().toString().slice(-6)}`;
    const created = await this.prisma.designEnquiry.create({
      data: {
        enquiryCode,
        customerName: name,
        mobileNumber: phone,
        designType: 'Website Request a Quote',
        designPurpose: productName,
        designRequirement: `Email: ${email}\n${details}`,
        requestedCompletionDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        status: 'NEW',
      },
    });

    return {
      success: true,
      id: created.id,
      enquiryNumber: created.enquiryCode,
    };
  }
}
