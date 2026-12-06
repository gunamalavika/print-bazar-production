import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProductsService } from './products.service';
import { ProductStatus, WatchAndBuyPlatform } from '@prisma/client';

export interface WatchAndBuyUpsertDto {
  platform?: 'YOUTUBE' | 'INSTAGRAM';
  videoUrl: string;
  title?: string | null;
  thumbnailUrl?: string | null;
  productId?: string | null;
  displayOrder?: number;
  isActive?: boolean;
}

export interface ParsedVideoInfo {
  platform: WatchAndBuyPlatform;
  externalId: string;
  normalizedUrl: string;
  embedUrl: string;
  autoThumbnailUrl: string | null;
  isShortsOrReel: boolean;
}

@Injectable()
export class WatchAndBuyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly productsService: ProductsService,
  ) {}

  /**
   * Strictly validate and parse YouTube / Instagram URLs on the server.
   * Rejects arbitrary HTML, JavaScript, or iframe snippets.
   */
  parseAndValidateVideoUrl(
    rawUrl: string,
    explicitPlatform?: 'YOUTUBE' | 'INSTAGRAM',
  ): ParsedVideoInfo {
    const trimmed = (rawUrl || '').trim();
    if (!trimmed) {
      throw new BadRequestException('Video URL is required.');
    }

    // Security: Reject HTML/iframe/script injections
    if (
      /[<>]/.test(trimmed) ||
      /javascript:/i.test(trimmed) ||
      /data:/i.test(trimmed) ||
      /<iframe/i.test(trimmed)
    ) {
      throw new BadRequestException(
        'Invalid video URL. Please paste a direct YouTube or Instagram link, not HTML or embed code.',
      );
    }

    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      throw new BadRequestException('Please enter a valid HTTP or HTTPS video URL.');
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new BadRequestException('Only HTTP and HTTPS video URLs are supported.');
    }

    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    const pathParts = parsed.pathname.split('/').filter(Boolean);

    // 1. YouTube detection
    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtu.be'
    ) {
      if (explicitPlatform && explicitPlatform !== 'YOUTUBE') {
        throw new BadRequestException(
          'The provided URL is a YouTube link, which does not match the selected Instagram platform.',
        );
      }

      let videoId = '';
      let isShorts = false;

      if (host === 'youtu.be') {
        videoId = pathParts[0] || '';
      } else if (pathParts[0] === 'shorts' && pathParts[1]) {
        videoId = pathParts[1];
        isShorts = true;
      } else if (pathParts[0] === 'embed' && pathParts[1]) {
        videoId = pathParts[1];
      } else if (pathParts[0] === 'live' && pathParts[1]) {
        videoId = pathParts[1];
      } else if (pathParts[0] === 'watch') {
        videoId = parsed.searchParams.get('v') || '';
      } else {
        videoId = parsed.searchParams.get('v') || '';
      }

      // Clean any extraneous characters from ID
      videoId = videoId.replace(/[^a-zA-Z0-9_-]/g, '');
      if (!videoId || videoId.length < 6 || videoId.length > 20) {
        throw new BadRequestException(
          'Could not extract a valid YouTube video ID from the provided URL.',
        );
      }

      return {
        platform: WatchAndBuyPlatform.YOUTUBE,
        externalId: videoId,
        normalizedUrl: isShorts
          ? `https://www.youtube.com/shorts/${videoId}`
          : `https://www.youtube.com/watch?v=${videoId}`,
        embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1`,
        autoThumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        isShortsOrReel: isShorts,
      };
    }

    // 2. Instagram detection
    if (host === 'instagram.com' || host === 'instagr.am') {
      if (explicitPlatform && explicitPlatform !== 'INSTAGRAM') {
        throw new BadRequestException(
          'The provided URL is an Instagram link, which does not match the selected YouTube platform.',
        );
      }

      const kind = pathParts[0]?.toLowerCase();
      const code = pathParts[1]?.replace(/[^a-zA-Z0-9_-]/g, '') || '';

      if (!['reel', 'reels', 'p', 'tv'].includes(kind || '') || !code || code.length < 5) {
        throw new BadRequestException(
          'Please provide a supported Instagram Reel or Video post URL (e.g. https://www.instagram.com/reel/...).',
        );
      }

      const canonicalKind = kind === 'reels' ? 'reel' : kind;
      return {
        platform: WatchAndBuyPlatform.INSTAGRAM,
        externalId: code,
        normalizedUrl: `https://www.instagram.com/${canonicalKind}/${code}/`,
        embedUrl: `https://www.instagram.com/${canonicalKind}/${code}/embed/`,
        autoThumbnailUrl: null,
        isShortsOrReel: true,
      };
    }

    throw new BadRequestException(
      'Unsupported video platform. Please provide a valid YouTube or Instagram video URL.',
    );
  }

  private sanitizeThumbnailUrl(url?: string | null): string | null {
    if (!url || !url.trim()) return null;
    const trimmed = url.trim();
    if (/[<>]/.test(trimmed) || /javascript:/i.test(trimmed)) {
      throw new BadRequestException('Invalid thumbnail URL.');
    }
    return trimmed;
  }

  private computeProductPricing(product: any): {
    sellingPrice: number;
    originalPrice?: number;
    discountPercent?: number;
    minQuantity: number;
  } {
    const basePrice = Number(product.basePrice) || 0;
    const minQuantity = Number(product.minQuantity) || 1;
    const matrices: any[] = Array.isArray(product.pricingMatrices)
      ? product.pricingMatrices
      : [];

    const activeMatrices = matrices.filter((m) => {
      const combo = (m.attributeCombination as any) || {};
      return !combo.isExcluded && combo.status !== 'EXCLUDED' && Number(m.unitPrice) > 0;
    });

    // Determine effective starting price using Print Bazar's existing pricing structure
    let sellingPrice = basePrice;
    let discountPercent: number | undefined;
    let originalPrice: number | undefined;

    if (sellingPrice <= 0 && activeMatrices.length > 0) {
      const sorted = [...activeMatrices].sort(
        (a, b) => Number(a.unitPrice) - Number(b.unitPrice),
      );
      sellingPrice = Number(sorted[0].unitPrice) || 0;
    }

    // Check if an explicit compare-at price or matrix discount exists
    const rawCompare =
      Number(product.originalPrice) || Number(product.compareAtPrice) || 0;
    if (rawCompare > sellingPrice && sellingPrice > 0) {
      originalPrice = rawCompare;
      discountPercent = Math.round(((rawCompare - sellingPrice) / rawCompare) * 100);
    } else if (activeMatrices.length > 0) {
      const discountedRow = activeMatrices.find((m) => {
        const combo = (m.attributeCombination as any) || {};
        return Number(combo.discountPercent) > 0;
      });
      if (discountedRow) {
        const pct = Number((discountedRow.attributeCombination as any).discountPercent);
        if (pct > 0 && pct < 100 && sellingPrice > 0) {
          discountPercent = Math.round(pct);
          originalPrice = Math.round((sellingPrice / (1 - pct / 100)) * 100) / 100;
        }
      }
    }

    return {
      sellingPrice,
      originalPrice,
      discountPercent,
      minQuantity,
    };
  }

  private formatLinkedProduct(product: any) {
    if (!product || !product.isActive || product.status !== ProductStatus.PUBLISHED) {
      return null;
    }
    const primaryImage =
      product.images?.find((img: any) => img.isPrimary)?.url ||
      product.images?.[0]?.url ||
      null;
    const pricing = this.computeProductPricing(product);

    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      categoryName: product.category?.name || null,
      imageUrl: primaryImage,
      sellingPrice: pricing.sellingPrice,
      originalPrice: pricing.originalPrice ?? null,
      discountPercent: pricing.discountPercent ?? null,
      minQuantity: pricing.minQuantity,
    };
  }

  async getPublicWatchAndBuy() {
    const settings = await this.productsService.getSiteSettings();
    const enabled = settings.watchAndBuyEnabled !== false;
    const heading = (settings.watchAndBuyHeading || 'Loved by 75,000+ Indian brands').trim() || 'Loved by 75,000+ Indian brands';

    if (!enabled) {
      return { enabled: false, heading, videos: [] };
    }

    const videos = await this.prisma.watchAndBuyVideo.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }],
      include: {
        product: {
          include: {
            category: { select: { id: true, name: true, slug: true } },
            images: {
              orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
              take: 2,
            },
            pricingMatrices: {
              orderBy: { minQty: 'asc' },
            },
          },
        },
      },
    });

    return {
      enabled: true,
      heading,
      videos: videos.map((v) => ({
        id: v.id,
        platform: v.platform,
        videoUrl: v.videoUrl,
        embedUrl: v.embedUrl,
        externalId: v.externalId,
        title: v.title,
        thumbnailUrl: v.thumbnailUrl,
        displayOrder: v.displayOrder,
        product: this.formatLinkedProduct(v.product),
      })),
    };
  }

  async getAdminWatchAndBuy() {
    const settings = await this.productsService.getSiteSettings();
    const enabled = settings.watchAndBuyEnabled !== false;
    const heading = (settings.watchAndBuyHeading || 'Loved by 75,000+ Indian brands').trim() || 'Loved by 75,000+ Indian brands';

    const videos = await this.prisma.watchAndBuyVideo.findMany({
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }],
      include: {
        product: {
          include: {
            category: { select: { id: true, name: true, slug: true } },
            images: {
              orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
              take: 1,
            },
            pricingMatrices: {
              orderBy: { minQty: 'asc' },
            },
          },
        },
      },
    });

    return {
      enabled,
      heading,
      videos: videos.map((v) => ({
        id: v.id,
        platform: v.platform,
        videoUrl: v.videoUrl,
        embedUrl: v.embedUrl,
        externalId: v.externalId,
        title: v.title,
        thumbnailUrl: v.thumbnailUrl,
        productId: v.productId,
        displayOrder: v.displayOrder,
        isActive: v.isActive,
        createdAt: v.createdAt,
        updatedAt: v.updatedAt,
        product: v.product
          ? {
              id: v.product.id,
              name: v.product.name,
              slug: v.product.slug,
              sku: v.product.sku,
              status: v.product.status,
              isActive: v.product.isActive,
              categoryName: v.product.category?.name || null,
              imageUrl: v.product.images?.[0]?.url || null,
              ...this.computeProductPricing(v.product),
            }
          : null,
      })),
    };
  }

  async createVideo(dto: WatchAndBuyUpsertDto) {
    const parsed = this.parseAndValidateVideoUrl(dto.videoUrl, dto.platform);

    // Prevent duplicate video entries
    const duplicate = await this.prisma.watchAndBuyVideo.findFirst({
      where: {
        platform: parsed.platform,
        externalId: parsed.externalId,
      },
    });
    if (duplicate) {
      throw new ConflictException(
        'This video URL has already been added to Watch & Buy.',
      );
    }

    const productId = dto.productId?.trim() || null;
    if (productId) {
      const exists = await this.prisma.product.findUnique({ where: { id: productId } });
      if (!exists) {
        throw new BadRequestException('Selected product does not exist.');
      }
    }

    const manualThumb = this.sanitizeThumbnailUrl(dto.thumbnailUrl);
    const finalThumbnail = manualThumb || parsed.autoThumbnailUrl;

    const count = await this.prisma.watchAndBuyVideo.count();
    const displayOrder =
      dto.displayOrder !== undefined && Number.isFinite(Number(dto.displayOrder))
        ? Number(dto.displayOrder)
        : count;

    return this.prisma.watchAndBuyVideo.create({
      data: {
        platform: parsed.platform,
        videoUrl: parsed.normalizedUrl,
        embedUrl: parsed.embedUrl,
        externalId: parsed.externalId,
        title: dto.title?.trim() || null,
        thumbnailUrl: finalThumbnail,
        productId,
        displayOrder,
        isActive: dto.isActive !== false,
      },
    });
  }

  async updateVideo(id: string, dto: WatchAndBuyUpsertDto) {
    const existing = await this.prisma.watchAndBuyVideo.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Watch & Buy video entry not found.');
    }

    const parsed = this.parseAndValidateVideoUrl(dto.videoUrl, dto.platform);

    const duplicate = await this.prisma.watchAndBuyVideo.findFirst({
      where: {
        id: { not: id },
        platform: parsed.platform,
        externalId: parsed.externalId,
      },
    });
    if (duplicate) {
      throw new ConflictException(
        'Another Watch & Buy entry already uses this video URL.',
      );
    }

    const productId = dto.productId?.trim() || null;
    if (productId) {
      const exists = await this.prisma.product.findUnique({ where: { id: productId } });
      if (!exists) {
        throw new BadRequestException('Selected product does not exist.');
      }
    }

    // If thumbnailUrl is explicitly passed as null/empty string, clear or fall back to auto thumbnail if requested
    let nextThumbnail: string | null;
    if (dto.thumbnailUrl === undefined) {
      nextThumbnail = existing.thumbnailUrl || parsed.autoThumbnailUrl;
    } else {
      const sanitized = this.sanitizeThumbnailUrl(dto.thumbnailUrl);
      nextThumbnail = sanitized;
    }

    return this.prisma.watchAndBuyVideo.update({
      where: { id },
      data: {
        platform: parsed.platform,
        videoUrl: parsed.normalizedUrl,
        embedUrl: parsed.embedUrl,
        externalId: parsed.externalId,
        title: dto.title !== undefined ? dto.title?.trim() || null : existing.title,
        thumbnailUrl: nextThumbnail,
        productId,
        displayOrder:
          dto.displayOrder !== undefined && Number.isFinite(Number(dto.displayOrder))
            ? Number(dto.displayOrder)
            : existing.displayOrder,
        isActive: dto.isActive !== undefined ? Boolean(dto.isActive) : existing.isActive,
      },
    });
  }

  async deleteVideo(id: string) {
    const existing = await this.prisma.watchAndBuyVideo.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Watch & Buy video entry not found.');
    }
    await this.prisma.watchAndBuyVideo.delete({ where: { id } });
    return { success: true, id };
  }

  async reorderVideos(orderedIds: string[]) {
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      throw new BadRequestException('orderedIds array is required.');
    }

    await this.prisma.$transaction(
      orderedIds.map((id, index) =>
        this.prisma.watchAndBuyVideo.updateMany({
          where: { id },
          data: { displayOrder: index },
        }),
      ),
    );

    return { success: true };
  }

  async searchProductsForLinking(search?: string, categoryId?: string) {
    const q = (search || '').trim();
    const products = await this.prisma.product.findMany({
      where: {
        isActive: true,
        ...(categoryId ? { categoryId } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { sku: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        images: {
          orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
          take: 1,
        },
        pricingMatrices: {
          orderBy: { minQty: 'asc' },
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      take: 100,
    });

    return products.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      sku: p.sku,
      status: p.status,
      categoryId: p.categoryId,
      categoryName: p.category?.name || 'Uncategorized',
      imageUrl: p.images?.[0]?.url || null,
      ...this.computeProductPricing(p),
    }));
  }
}
