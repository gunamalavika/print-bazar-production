import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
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
};

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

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
          pricingSource: true,
        },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      });

    try {
      return await queryProducts();
    } catch (err: any) {
      if (err?.message?.includes('keyPoints') || err?.message?.includes('designGuidelines') || err?.message?.includes('column')) {
        await this.prisma.$executeRawUnsafe(
          'ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "keyPoints" text[] DEFAULT ARRAY[]::text[];'
        );
        await this.prisma.$executeRawUnsafe(
          'ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "designGuidelines" text;'
        );
        return await queryProducts();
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

    return product;
  }

  async listCategories() {
    return this.prisma.productCategory.findMany({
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
    return this.prisma.categoryBanner.upsert({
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
  }

  async deleteCategoryBanner(categoryId: string) {
    const existing = await this.prisma.categoryBanner.findUnique({ where: { categoryId } });
    if (!existing) return { deleted: false };
    await this.prisma.categoryBanner.delete({ where: { categoryId } });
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
    return this.prisma.productBanner.upsert({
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
  }

  async deleteProductBanner(productId: string) {
    const existing = await this.prisma.productBanner.findUnique({ where: { productId } });
    if (!existing) return { deleted: false };
    await this.prisma.productBanner.delete({ where: { productId } });
    return { deleted: true, productId };
  }

  private getSiteSettingsFilePath(): string {
    const uploadDir = path.join(process.cwd(), 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    return path.join(uploadDir, 'site-settings.json');
  }

  async getSiteSettings(): Promise<SiteSettingsDto> {
    try {
      const filePath = this.getSiteSettingsFilePath();
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf-8');
        const parsed = JSON.parse(raw);
        return {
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
        };
      }
    } catch {
      // Fallback to defaults on read/parse error
    }
    return DEFAULT_SITE_SETTINGS;
  }

  async updateSiteSettings(dto: Partial<SiteSettingsDto>): Promise<SiteSettingsDto> {
    const current = await this.getSiteSettings();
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
      updatedAt: new Date().toISOString(),
    };

    const filePath = this.getSiteSettingsFilePath();
    fs.writeFileSync(filePath, JSON.stringify(updated, null, 2), 'utf-8');
    return updated;
  }
}
