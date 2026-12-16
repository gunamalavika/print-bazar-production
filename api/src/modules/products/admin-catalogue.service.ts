import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import * as fs from 'fs';
import * as path from 'path';
import {
  CreateCategoryDto,
  UpdateCategoryDto,
  CreateProductDto,
  UpdateProductDto,
  CreateProductOptionGroupDto,
  UpdateProductOptionGroupDto,
  CreateReusableOptionGroupDto,
  UpdateReusableOptionGroupDto,
  CreateProductOptionDto,
  UpdateProductOptionDto,
  BulkOptionsDto,
  CreateProductConfigurationRuleDto,
  UpdateProductConfigurationRuleDto,
  ConfigurePricingSourceDto,
  SyncPricingSheetDto,
  CreateProductImageDto,
  UpdateProductImageDto,
  CreateInventoryItemDto,
  UpdateInventoryItemDto,
  RecordStockMovementDto,
  CreatePricingRuleDto,
  UpdatePricingRuleDto,
  BatchPricingRulesDto,
  ProductStatusDto,
  SaveProductAdditionalPricingDto,
  ProductAdditionalPricingTierDto,
} from './dto/catalogue.dto';
import { Prisma } from '@prisma/client';
import { S3StorageService } from '../storage/s3-storage.service';

@Injectable()
export class AdminCatalogueService {
  private readonly logger = new Logger(AdminCatalogueService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly storageService: S3StorageService,
  ) {}

  // ==========================================
  // PRODUCT BADGES MANAGEMENT
  // ==========================================

  async listProductBadges() {
    return this.prisma.productBadge.findMany({
      include: {
        _count: { select: { products: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createProductBadge(dto: {
    name: string;
    backgroundColor?: string;
    textColor?: string;
    isActive?: boolean;
  }) {
    if (!dto.name?.trim()) {
      throw new BadRequestException('Badge name is required');
    }
    return this.prisma.productBadge.create({
      data: {
        name: dto.name.trim(),
        backgroundColor: dto.backgroundColor?.trim() || '#F4C41C',
        textColor: dto.textColor?.trim() || '#000000',
        isActive: dto.isActive !== undefined ? Boolean(dto.isActive) : true,
      },
      include: {
        _count: { select: { products: true } },
      },
    });
  }

  async updateProductBadge(
    id: string,
    dto: { name?: string; backgroundColor?: string; textColor?: string; isActive?: boolean },
  ) {
    const existing = await this.prisma.productBadge.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Product badge not found');
    }
    if (dto.name !== undefined && !dto.name.trim()) {
      throw new BadRequestException('Badge name cannot be empty');
    }
    return this.prisma.productBadge.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.backgroundColor !== undefined ? { backgroundColor: dto.backgroundColor.trim() } : {}),
        ...(dto.textColor !== undefined ? { textColor: dto.textColor.trim() } : {}),
        ...(dto.isActive !== undefined ? { isActive: Boolean(dto.isActive) } : {}),
      },
      include: {
        _count: { select: { products: true } },
      },
    });
  }

  async deleteProductBadge(id: string) {
    const existing = await this.prisma.productBadge.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Product badge not found');
    }
    await this.prisma.$transaction([
      this.prisma.product.updateMany({
        where: { badgeId: id },
        data: { badgeId: null },
      }),
      this.prisma.productBadge.delete({ where: { id } }),
    ]);
    return { success: true };
  }

  // ==========================================
  // CATEGORIES MANAGEMENT
  // ==========================================

  async listCategories() {
    return this.prisma.productCategory.findMany({
      include: {
        parent: {
          select: { id: true, name: true, slug: true },
        },
        _count: {
          select: { products: true, children: true },
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
  }

  async getCategoryById(id: string) {
    const cat = await this.prisma.productCategory.findUnique({
      where: { id },
      include: {
        products: {
          select: {
            id: true,
            name: true,
            slug: true,
            sku: true,
            status: true,
            basePrice: true,
          },
        },
        _count: {
          select: { products: true },
        },
      },
    });
    if (!cat) {
      throw new NotFoundException(`Category with ID '${id}' not found`);
    }
    return cat;
  }

  async createCategory(dto: CreateCategoryDto, actorId?: string) {
    const existing = await this.prisma.productCategory.findUnique({
      where: { slug: dto.slug },
    });
    if (existing) {
      throw new ConflictException(`Category slug '${dto.slug}' already exists`);
    }

    let resolvedParentId: string | null = null;
    if (dto.parentId) {
      const parentCat = await this.prisma.productCategory.findUnique({
        where: { id: dto.parentId },
      });
      if (!parentCat) {
        throw new BadRequestException('Selected parent category does not exist.');
      }
      if (parentCat.parentId) {
        throw new BadRequestException('Subcategories cannot be nested under another subcategory.');
      }
      resolvedParentId = parentCat.id;
    }

    const category = await this.prisma.productCategory.create({
      data: {
        name: dto.name,
        slug: dto.slug,
        description: dto.description,
        image: dto.image,
        parentId: resolvedParentId,
        sortOrder: dto.sortOrder ?? 0,
        isActive: dto.isActive ?? true,
      },
      include: {
        parent: { select: { id: true, name: true, slug: true } },
        _count: { select: { products: true, children: true } },
      },
    });

    await this.auditService.log({
      actorId,
      action: 'CATEGORY_CREATED',
      entity: 'ProductCategory',
      entityId: category.id,
      newState: category,
    });

    return category;
  }

  async updateCategory(id: string, dto: UpdateCategoryDto, actorId?: string) {
    const current = await this.getCategoryById(id);

    if (dto.slug && dto.slug !== current.slug) {
      const existing = await this.prisma.productCategory.findUnique({
        where: { slug: dto.slug },
      });
      if (existing) {
        throw new ConflictException(`Category slug '${dto.slug}' already exists`);
      }
    }

    let resolvedParentId: string | null = current.parentId;
    if (dto.parentId !== undefined) {
      if (!dto.parentId) {
        resolvedParentId = null;
      } else {
        if (dto.parentId === id) {
          throw new BadRequestException('A category cannot be its own parent.');
        }
        const parentCat = await this.prisma.productCategory.findUnique({
          where: { id: dto.parentId },
        });
        if (!parentCat) {
          throw new BadRequestException('Selected parent category does not exist.');
        }
        if (parentCat.parentId) {
          throw new BadRequestException('Subcategories cannot be nested under another subcategory.');
        }
        const childCount = await this.prisma.productCategory.count({
          where: { parentId: id },
        });
        if (childCount > 0) {
          throw new BadRequestException(
            'Cannot convert a main category with subcategories into a subcategory. Reassign or remove its subcategories first.',
          );
        }
        resolvedParentId = parentCat.id;
      }
    }

    const updated = await this.prisma.productCategory.update({
      where: { id },
      data: {
        name: dto.name,
        slug: dto.slug,
        description: dto.description,
        image: dto.image,
        parentId: resolvedParentId,
        sortOrder: dto.sortOrder,
        isActive: dto.isActive,
      },
      include: {
        parent: { select: { id: true, name: true, slug: true } },
        _count: { select: { products: true, children: true } },
      },
    });

    await this.auditService.log({
      actorId,
      action: 'CATEGORY_UPDATED',
      entity: 'ProductCategory',
      entityId: id,
      previousState: current,
      newState: updated,
    });

    return updated;
  }

  async deleteCategory(id: string, actorId?: string) {
    const category = await this.getCategoryById(id);
    const productCount = await this.prisma.product.count({
      where: { categoryId: id },
    });

    const childrenCount = await this.prisma.productCategory.count({
      where: { parentId: id },
    });

    if (childrenCount > 0) {
      throw new BadRequestException(
        `Cannot delete category '${category.name}' because it has ${childrenCount} subcategories. Reassign or remove subcategories first.`,
      );
    }

    if (productCount > 0) {
      throw new BadRequestException(
        `Cannot delete category '${category.name}' because it contains ${productCount} products. Reassign or delete products first.`,
      );
    }

    await this.prisma.productCategory.delete({ where: { id } });

    await this.auditService.log({
      actorId,
      action: 'CATEGORY_DELETED',
      entity: 'ProductCategory',
      entityId: id,
      previousState: category,
    });

    return { success: true, message: `Category '${category.name}' deleted successfully` };
  }

  // ==========================================
  // PRODUCTS MANAGEMENT
  // ==========================================

  async listProducts(query: {
    categoryId?: string;
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.status ? { status: query.status as any } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { sku: { contains: query.search, mode: 'insensitive' } },
              { slug: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const fetchProducts = () =>
      Promise.all([
        this.prisma.product.count({ where }),
        this.prisma.product.findMany({
          where,
          include: {
            category: { select: { id: true, name: true, slug: true } },
            images: {
              orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
            },
            optionGroups: {
              include: {
                options: {
                  orderBy: { sortOrder: 'asc' },
                },
              },
              orderBy: { sortOrder: 'asc' },
            },
            configurationRules: {
              orderBy: { createdAt: 'asc' },
            },
            pricingSource: true,
          },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
          skip,
          take: limit,
        }),
      ]);

    let total: number;
    let products: any[];

    try {
      [total, products] = await fetchProducts();
    } catch (err: any) {
      if (err?.message?.includes('keyPoints') || err?.message?.includes('column')) {
        await this.prisma.$executeRawUnsafe(
          'ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "keyPoints" text[] DEFAULT ARRAY[]::text[];'
        );
        [total, products] = await fetchProducts();
      } else {
        throw err;
      }
    }

    return {
      data: products,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getProductById(id: string) {
    const fetchProduct = () =>
      this.prisma.product.findUnique({
        where: { id },
        include: {
          category: true,
          images: {
            orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
          },
          optionGroups: {
            include: {
              options: {
                orderBy: { sortOrder: 'asc' },
              },
            },
            orderBy: { sortOrder: 'asc' },
          },
          configurationRules: {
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
          pricingSource: {
            include: {
              syncLogs: {
                take: 10,
                orderBy: { createdAt: 'desc' },
              },
            },
          },
        },
      });

    let product;
    try {
      product = await fetchProduct();
    } catch (err: any) {
      if (err?.message?.includes('keyPoints') || err?.message?.includes('column')) {
        await this.prisma.$executeRawUnsafe(
          'ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "keyPoints" text[] DEFAULT ARRAY[]::text[];'
        );
        product = await fetchProduct();
      } else {
        throw err;
      }
    }

    if (!product) {
      throw new NotFoundException(`Product with ID '${id}' not found`);
    }

    return {
      ...product,
      designGuidelinesPdfUrl: (product as any).howToOrderConfig?.designGuidelinesPdfUrl ?? null,
      designGuidelinesPdfName: (product as any).howToOrderConfig?.designGuidelinesPdfName ?? null,
    };
  }

  async getNextProductSku(): Promise<{ sku: string }> {
    const existingProducts = await this.prisma.product.findMany({
      select: { sku: true },
      where: { sku: { startsWith: 'PB-' } },
    });
    let maxNum = 99;
    for (const p of existingProducts) {
      const match = p.sku?.match(/^PB-(\d+)$/i);
      if (match) {
        const val = parseInt(match[1], 10);
        if (!isNaN(val) && val > maxNum) {
          maxNum = val;
        }
      }
    }
    let candidate = `PB-${maxNum + 1}`;
    let attempts = 0;
    while (
      (await this.prisma.product.findUnique({ where: { sku: candidate } })) &&
      attempts < 100
    ) {
      maxNum++;
      candidate = `PB-${maxNum + 1}`;
      attempts++;
    }
    return { sku: candidate };
  }

  private sanitizeDesignGuidelinesPdfUrl(rawUrl?: string | null): string | null {
    if (!rawUrl || !rawUrl.trim()) return null;
    const trimmed = rawUrl.trim();
    if (/[<>]/.test(trimmed) || /javascript:/i.test(trimmed) || /data:/i.test(trimmed)) {
      throw new BadRequestException('Invalid Design Guidelines PDF URL.');
    }
    if (trimmed.startsWith('/uploads/') || trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }
    throw new BadRequestException('Design Guidelines PDF URL must be an uploaded /uploads/... path or a valid HTTP/HTTPS URL.');
  }

  private sanitizeHowToOrderConfig(raw: any) {
    if (!raw || typeof raw !== 'object') return null;

    const enabled = Boolean(raw.enabled);
    const heading = typeof raw.heading === 'string' ? raw.heading.trim().slice(0, 200) : '';

    // Sanitize description: strip scripts, iframes, event handlers, and javascript: URIs
    let description = typeof raw.description === 'string' ? raw.description.trim() : '';
    if (description) {
      description = description
        .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
        .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
        .replace(/\son\w+\s*=\s*(['"]).*?\1/gi, '')
        .replace(/\son\w+\s*=\s*[^\s>]+/gi, '')
        .replace(/javascript:/gi, '');
    }

    // Validate & parse optional video URL
    let videoPlatform: 'YOUTUBE' | 'INSTAGRAM' | undefined;
    let videoUrl = typeof raw.videoUrl === 'string' ? raw.videoUrl.trim() : '';
    let embedUrl: string | undefined;
    let isVerticalVideo = false;
    let autoThumbnailUrl: string | null = null;

    if (videoUrl) {
      if (/[<>]/.test(videoUrl) || /javascript:/i.test(videoUrl) || /data:/i.test(videoUrl)) {
        throw new BadRequestException('Invalid How to Order video URL.');
      }
      let parsed: URL;
      try {
        parsed = new URL(videoUrl);
      } catch {
        throw new BadRequestException('How to Order video URL must be a valid HTTP/HTTPS link.');
      }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new BadRequestException('Only HTTP and HTTPS video URLs are supported.');
      }
      const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
      const parts = parsed.pathname.split('/').filter(Boolean);

      if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be') {
        videoPlatform = 'YOUTUBE';
        let vid = '';
        if (host === 'youtu.be') vid = parts[0] || '';
        else if (parts[0] === 'shorts' && parts[1]) {
          vid = parts[1];
          isVerticalVideo = true;
        } else if (parts[0] === 'embed' && parts[1]) vid = parts[1];
        else if (parts[0] === 'live' && parts[1]) vid = parts[1];
        else vid = parsed.searchParams.get('v') || '';

        vid = vid.replace(/[^a-zA-Z0-9_-]/g, '');
        if (!vid || vid.length < 6 || vid.length > 20) {
          throw new BadRequestException('Could not extract a valid YouTube video ID for How to Order.');
        }
        videoUrl = isVerticalVideo
          ? `https://www.youtube.com/shorts/${vid}`
          : `https://www.youtube.com/watch?v=${vid}`;
        embedUrl = `https://www.youtube-nocookie.com/embed/${vid}?autoplay=1&rel=0&playsinline=1`;
        autoThumbnailUrl = `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
      } else if (host === 'instagram.com' || host === 'instagr.am') {
        videoPlatform = 'INSTAGRAM';
        const kind = parts[0]?.toLowerCase();
        const code = parts[1]?.replace(/[^a-zA-Z0-9_-]/g, '') || '';
        if (!['reel', 'reels', 'p', 'tv'].includes(kind || '') || !code || code.length < 5) {
          throw new BadRequestException('Please provide a valid Instagram Reel or Video URL.');
        }
        const canonicalKind = kind === 'reels' ? 'reel' : kind;
        isVerticalVideo = true;
        videoUrl = `https://www.instagram.com/${canonicalKind}/${code}/`;
        embedUrl = `https://www.instagram.com/${canonicalKind}/${code}/embed/`;
      } else {
        throw new BadRequestException('How to Order supports YouTube and Instagram video URLs only.');
      }
    }

    let thumbnailUrl: string | null = null;
    if (typeof raw.thumbnailUrl === 'string' && raw.thumbnailUrl.trim()) {
      const t = raw.thumbnailUrl.trim();
      if (/[<>]/.test(t) || /javascript:/i.test(t)) {
        throw new BadRequestException('Invalid How to Order thumbnail URL.');
      }
      thumbnailUrl = t;
    } else if (raw.thumbnailUrl === undefined && autoThumbnailUrl) {
      thumbnailUrl = autoThumbnailUrl;
    } else if (raw.thumbnailUrl === '' && raw.useAutoThumbnail && autoThumbnailUrl) {
      thumbnailUrl = autoThumbnailUrl;
    }

    const ctaEnabled = Boolean(raw.ctaEnabled);
    const ctaText = typeof raw.ctaText === 'string' ? raw.ctaText.trim().slice(0, 80) : '';
    let ctaUrl = typeof raw.ctaUrl === 'string' ? raw.ctaUrl.trim() : '';
    if (ctaUrl) {
      if (/[<>]/.test(ctaUrl) || /javascript:/i.test(ctaUrl) || /data:/i.test(ctaUrl)) {
        throw new BadRequestException('Invalid How to Order CTA URL.');
      }
    }
    const allowedIcons = ['NONE', 'WHATSAPP', 'PHONE', 'ARROW', 'CHAT', 'CART'];
    const ctaIcon = allowedIcons.includes(raw.ctaIcon) ? raw.ctaIcon : 'NONE';
    const ctaTarget = raw.ctaTarget === '_blank' ? '_blank' : '_self';

    return {
      enabled,
      videoPlatform: videoPlatform || raw.videoPlatform || 'YOUTUBE',
      videoUrl,
      embedUrl: embedUrl || null,
      isVerticalVideo,
      thumbnailUrl,
      heading,
      description,
      ctaEnabled,
      ctaText,
      ctaUrl,
      ctaIcon,
      ctaTarget,
    };
  }

  async createProduct(dto: CreateProductDto, actorId?: string) {
    // 1. Verify Category exists
    const category = await this.prisma.productCategory.findUnique({
      where: { id: dto.categoryId },
    });
    if (!category) {
      throw new NotFoundException(`Category with ID '${dto.categoryId}' not found`);
    }

    // 2. Verify unique slug and SKU
    const existingSlug = await this.prisma.product.findUnique({ where: { slug: dto.slug } });
    if (existingSlug) {
      throw new ConflictException(`Product slug '${dto.slug}' already in use`);
    }

    let finalSku = dto.sku ? dto.sku.trim().toUpperCase() : '';
    if (!finalSku) {
      const { sku: autoSku } = await this.getNextProductSku();
      finalSku = autoSku;
    } else {
      const existingSku = await this.prisma.product.findUnique({ where: { sku: finalSku } });
      if (existingSku) {
        // If an auto-generated numeric PB-xxx collided, automatically resolve to next guaranteed unique SKU
        if (/^PB-\d+$/i.test(finalSku)) {
          const { sku: autoSku } = await this.getNextProductSku();
          finalSku = autoSku;
        } else {
          throw new ConflictException(`Product SKU '${finalSku}' already in use`);
        }
      }
    }

    // Double check uniqueness
    const existingFinalSku = await this.prisma.product.findUnique({ where: { sku: finalSku } });
    if (existingFinalSku) {
      const { sku: autoSku } = await this.getNextProductSku();
      finalSku = autoSku;
    }

    // 3. Create Product with initial Images, Option Groups, Rules, and Pricing Source
    const product = await this.prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          categoryId: dto.categoryId,
          badgeId: (dto as any).badgeId || null,
          name: dto.name,
          slug: dto.slug,
          sku: finalSku,
          description: dto.description,
          status: (dto.status as any) || ProductStatusDto.DRAFT,
          pricingModel: dto.pricingModel || 'SINGLE_FIXED_QUANTITY',
          basePrice: dto.basePrice,
          minQuantity: dto.minQuantity || 1,
          quantityStep: dto.quantityStep !== undefined ? dto.quantityStep : (dto.pricingModel === 'BULK_RANGE' ? 0 : 100),
          maxQuantity: dto.maxQuantity || 100000,
          productionDays: dto.productionDays || 2,
          sortOrder: dto.sortOrder || 0,
          isFeatured: dto.isFeatured ?? false,
          tags: dto.tags || [],
          keyPoints: dto.keyPoints || [],
          designGuidelines: dto.designGuidelines,
          seoTitle: dto.seoTitle,
          seoDescription: dto.seoDescription,
          trackInventory: dto.trackInventory ?? false,
          stockQuantity: dto.stockQuantity || 0,
          lowStockAlert: dto.lowStockAlert || 10,
          defaultSize: dto.defaultSize,
          isStudioConfigured: true,
          configVersion: 1,
          artworkRequirement: (dto.artworkRequirement as any) || 'OPTIONAL',
          artworkPrice: dto.artworkPrice !== undefined ? dto.artworkPrice : 0,
          artworkQualityVerification: dto.artworkQualityVerification ?? true,
          minimumArtworkMegapixels: dto.minimumArtworkMegapixels !== undefined ? dto.minimumArtworkMegapixels : 1.0,
          artworkFileFormats: dto.artworkFileFormats || ['PDF', 'AI', 'PSD', 'TIFF', 'PNG', 'JPG'],
          maxArtworkFileSizeMb: dto.maxArtworkFileSizeMb || 50,
          referenceImageRequirement: (dto.referenceImageRequirement as any) || 'DISABLED',
          designServiceRequirement: (dto.designServiceRequirement as any) || 'OPTIONAL',
          designServicePrice: dto.designServicePrice !== undefined ? dto.designServicePrice : 150,
          designServiceFee: dto.designServiceFee !== undefined ? dto.designServiceFee : (dto.designServicePrice !== undefined ? dto.designServicePrice : 150),
          allowMultipleVariants: dto.allowMultipleVariants ?? false,
          variantDimensions: dto.variantDimensions || [],
          personalizationTemplateId: dto.personalizationTemplateId || null,
          personalizationConfig: (dto.personalizationConfig as any) || null,
          howToOrderConfig: (() => {
            const base = this.sanitizeHowToOrderConfig(dto.howToOrderConfig);
            const pdfUrl = this.sanitizeDesignGuidelinesPdfUrl(dto.designGuidelinesPdfUrl);
            const pdfName = dto.designGuidelinesPdfName?.trim() || null;
            if (!base && !pdfUrl) return null;
            return {
              ...(base || { enabled: false }),
              ...(pdfUrl !== null || dto.designGuidelinesPdfUrl !== undefined
                ? { designGuidelinesPdfUrl: pdfUrl, designGuidelinesPdfName: pdfName }
                : {}),
            } as any;
          })(),
          shippingChargeType: dto.shippingChargeType || 'DEFAULT',
          unitWeightGrams: dto.unitWeightGrams !== undefined ? dto.unitWeightGrams : 0,
          bulkTierWeights: dto.bulkTierWeights !== undefined ? (dto.bulkTierWeights as any) : [],
          packagingProfileId: dto.packagingProfileId || null,
          isShippable: dto.isShippable !== undefined ? dto.isShippable : true,
          courierCharge: dto.courierCharge !== undefined ? dto.courierCharge : 100,
          perAdditionalQtyRate: dto.perAdditionalQtyRate !== undefined ? dto.perAdditionalQtyRate : 0,
          freeShippingThreshold: dto.freeShippingThreshold !== undefined ? dto.freeShippingThreshold : 1000,
          allowCod: dto.allowCod !== undefined ? dto.allowCod : true,
          codSurcharge: dto.codSurcharge !== undefined ? dto.codSurcharge : 50,
        } as any,
      });

      // Add Images if provided
      if (dto.images && dto.images.length > 0) {
        for (let i = 0; i < dto.images.length; i++) {
          const img = dto.images[i];
          await tx.productImage.create({
            data: {
              productId: created.id,
              url: img.url,
              storageKey: img.storageKey,
              altText: img.altText || created.name,
              caption: img.caption,
              sortOrder: img.sortOrder ?? i,
              isPrimary: img.isPrimary ?? i === 0,
            },
          });
        }
      }

      // Add Option Groups & Options if provided
      if (dto.optionGroups && dto.optionGroups.length > 0) {
        for (let i = 0; i < dto.optionGroups.length; i++) {
          const g = dto.optionGroups[i];
          const groupRecord = await tx.productOptionGroup.create({
            data: {
              productId: created.id,
              reusableGroupId: g.reusableGroupId || null,
              name: g.name,
              code: g.code,
              inputType: g.inputType || 'SELECT',
              description: g.description,
              isRequired: g.isRequired ?? true,
              isCustomerVisible: g.isCustomerVisible ?? true,
              sortOrder: g.sortOrder ?? i,
              enableAdditionalPricing: Boolean(g.enableAdditionalPricing),
              selectionBehavior: g.selectionBehavior || 'SINGLE',
              isActive: g.isActive ?? true,
            },
          });

          if (g.options && g.options.length > 0) {
            for (let j = 0; j < g.options.length; j++) {
              const opt = g.options[j];
              await tx.productOption.create({
                data: {
                  groupId: groupRecord.id,
                  label: opt.label,
                  value: opt.value,
                  priceModifierType: opt.priceModifierType || 'FIXED',
                  priceModifier: opt.priceModifier || 0,
                  sortOrder: opt.sortOrder ?? j,
                  isDefault: opt.isDefault ?? j === 0,
                  isActive: opt.isActive ?? true,
                  fileCount: opt.fileCount,
                  fileSlotLabels: opt.fileSlotLabels || [],
                  minMegapixels: opt.minMegapixels,
                  imageUrl: opt.imageUrl || null,
                },
              });
            }
          }
        }
      }

      // Add Configuration Rules if provided
      if (dto.configurationRules && dto.configurationRules.length > 0) {
        for (let i = 0; i < dto.configurationRules.length; i++) {
          const r = dto.configurationRules[i];
          await tx.productConfigurationRule.create({
            data: {
              productId: created.id,
              name: r.name,
              conditionGroupCode: r.conditionGroupCode,
              conditionOperator: r.conditionOperator || 'EQUALS',
              conditionOptionValue: r.conditionOptionValue,
              actionType: r.actionType,
              targetGroupCode: r.targetGroupCode,
              targetOptionValue: r.targetOptionValue,
              actionPayload: r.actionPayload as any,
              isActive: r.isActive ?? true,
            },
          });
        }
      }

      // Add Pricing Source if provided
      if (dto.pricingSource) {
        await tx.productPricingSource.create({
          data: {
            productId: created.id,
            sourceType: dto.pricingSource.sourceType || 'GOOGLE_SHEETS',
            spreadsheetId: dto.pricingSource.spreadsheetId,
            worksheetName: dto.pricingSource.worksheetName,
            apiKey: dto.pricingSource.apiKey,
            columnMapping: dto.pricingSource.columnMapping as any,
          },
        });
      }

      return created;
    });

    await this.auditService.log({
      actorId,
      action: 'PRODUCT_CREATED',
      entity: 'Product',
      entityId: product.id,
      newState: product,
    });

    return this.getProductById(product.id);
  }

  async updateProduct(id: string, dto: UpdateProductDto, actorId?: string) {
    const current = await this.getProductById(id);

    if (dto.slug && dto.slug !== current.slug) {
      const existing = await this.prisma.product.findUnique({ where: { slug: dto.slug } });
      if (existing) {
        throw new ConflictException(`Product slug '${dto.slug}' already exists`);
      }
    }

    if (dto.sku && dto.sku !== current.sku) {
      const existing = await this.prisma.product.findUnique({ where: { sku: dto.sku } });
      if (existing) {
        throw new ConflictException(`Product SKU '${dto.sku}' already exists`);
      }
    }

    const updated = await this.prisma.product.update({
      where: { id },
      data: {
        categoryId: dto.categoryId,
        ...((dto as any).badgeId !== undefined ? { badgeId: (dto as any).badgeId || null } : {}),
        name: dto.name,
        slug: dto.slug,
        sku: dto.sku,
        description: dto.description,
        status: dto.status as any,
        pricingModel: dto.pricingModel,
        basePrice: dto.basePrice,
        minQuantity: dto.minQuantity,
        quantityStep: dto.quantityStep,
        maxQuantity: dto.maxQuantity,
        productionDays: dto.productionDays,
        sortOrder: dto.sortOrder,
        isFeatured: dto.isFeatured,
        tags: dto.tags,
        keyPoints: dto.keyPoints !== undefined ? dto.keyPoints : undefined,
        designGuidelines: dto.designGuidelines !== undefined ? dto.designGuidelines : current.designGuidelines,
        seoTitle: dto.seoTitle,
        seoDescription: dto.seoDescription,
        trackInventory: dto.trackInventory,
        stockQuantity: dto.stockQuantity,
        lowStockAlert: dto.lowStockAlert,
        defaultSize: dto.defaultSize,
        isActive: dto.isActive,
        artworkRequirement: dto.artworkRequirement as any,
        artworkPrice: dto.artworkPrice,
        artworkQualityVerification: dto.artworkQualityVerification,
        minimumArtworkMegapixels: dto.minimumArtworkMegapixels,
        artworkFileFormats: dto.artworkFileFormats,
        maxArtworkFileSizeMb: dto.maxArtworkFileSizeMb,
        designServiceFee: dto.designServiceFee,
        allowMultipleVariants: dto.allowMultipleVariants !== undefined ? dto.allowMultipleVariants : current.allowMultipleVariants,
        variantDimensions: dto.variantDimensions !== undefined ? dto.variantDimensions : current.variantDimensions,
        personalizationTemplateId: dto.personalizationTemplateId !== undefined ? (dto.personalizationTemplateId || null) : current.personalizationTemplateId,
        personalizationConfig: dto.personalizationConfig !== undefined ? (dto.personalizationConfig as any) : current.personalizationConfig,
        howToOrderConfig: (() => {
          const prevHto = ((current as any).howToOrderConfig || {}) as Record<string, any>;
          const nextBase =
            dto.howToOrderConfig !== undefined
              ? this.sanitizeHowToOrderConfig(dto.howToOrderConfig)
              : prevHto;
          const nextPdfUrl =
            dto.designGuidelinesPdfUrl !== undefined
              ? this.sanitizeDesignGuidelinesPdfUrl(dto.designGuidelinesPdfUrl)
              : prevHto.designGuidelinesPdfUrl ?? null;
          const nextPdfName =
            dto.designGuidelinesPdfName !== undefined
              ? dto.designGuidelinesPdfName?.trim() || null
              : prevHto.designGuidelinesPdfName ?? null;
          if (!nextBase && !nextPdfUrl) return null;
          return {
            ...(nextBase || { enabled: false }),
            designGuidelinesPdfUrl: nextPdfUrl,
            designGuidelinesPdfName: nextPdfName,
          } as any;
        })(),
        referenceImageRequirement: dto.referenceImageRequirement as any,
        designServiceRequirement: dto.designServiceRequirement as any,
        designServicePrice: dto.designServicePrice,
        shippingChargeType: dto.shippingChargeType,
        unitWeightGrams: dto.unitWeightGrams,
        bulkTierWeights: dto.bulkTierWeights !== undefined ? (dto.bulkTierWeights as any) : undefined,
        packagingProfileId: dto.packagingProfileId !== undefined ? (dto.packagingProfileId || null) : undefined,
        isShippable: dto.isShippable !== undefined ? dto.isShippable : undefined,
        courierCharge: dto.courierCharge,
        perAdditionalQtyRate: dto.perAdditionalQtyRate,
        freeShippingThreshold: dto.freeShippingThreshold,
        allowCod: dto.allowCod,
        codSurcharge: dto.codSurcharge,
      } as any,
    });

    // Handle Option Groups full replacement if passed
    if (dto.optionGroups !== undefined) {
      await this.prisma.$transaction(async (tx) => {
        const existingGroups = await tx.productOptionGroup.findMany({
          where: { productId: id },
          select: { id: true },
        });
        const groupIds = existingGroups.map((g) => g.id);

        await tx.productOption.deleteMany({
          where: { groupId: { in: groupIds } },
        });
        await tx.productOptionGroup.deleteMany({
          where: { productId: id },
        });

        for (let i = 0; i < dto.optionGroups!.length; i++) {
          const g = dto.optionGroups![i];
          const groupRecord = await tx.productOptionGroup.create({
            data: {
              productId: id,
              reusableGroupId: g.reusableGroupId || null,
              name: g.name,
              code: g.code,
              inputType: g.inputType || 'SELECT',
              description: g.description,
              isRequired: g.isRequired ?? true,
              isCustomerVisible: g.isCustomerVisible ?? true,
              sortOrder: g.sortOrder ?? i,
              enableAdditionalPricing: Boolean(g.enableAdditionalPricing),
              selectionBehavior: g.selectionBehavior || 'SINGLE',
              isActive: g.isActive ?? true,
            },
          });

          if (g.options && g.options.length > 0) {
            for (let j = 0; j < g.options.length; j++) {
              const opt = g.options[j];
              await tx.productOption.create({
                data: {
                  groupId: groupRecord.id,
                  label: opt.label,
                  value: opt.value,
                  priceModifierType: opt.priceModifierType || 'FIXED',
                  priceModifier: opt.priceModifier || 0,
                  sortOrder: opt.sortOrder ?? j,
                  isDefault: opt.isDefault ?? j === 0,
                  isActive: opt.isActive ?? true,
                  fileCount: opt.fileCount,
                  fileSlotLabels: opt.fileSlotLabels || [],
                  minMegapixels: opt.minMegapixels,
                  imageUrl: opt.imageUrl || null,
                },
              });
            }
          }
        }
      });
    }

    // Handle Configuration Rules replacement if passed
    if (dto.configurationRules !== undefined) {
      this.validateRules(dto.configurationRules);
      await this.prisma.$transaction(async (tx) => {
        await tx.productConfigurationRule.deleteMany({
          where: { productId: id },
        });

        for (let i = 0; i < dto.configurationRules!.length; i++) {
          const r = dto.configurationRules![i];
          await tx.productConfigurationRule.create({
            data: {
              productId: id,
              name: r.name,
              conditionGroupCode: r.conditionGroupCode,
              conditionOperator: r.conditionOperator || 'EQUALS',
              conditionOptionValue: r.conditionOptionValue,
              actionType: r.actionType,
              targetGroupCode: r.targetGroupCode,
              targetOptionValue: r.targetOptionValue,
              actionPayload: r.actionPayload as any,
              isActive: r.isActive ?? true,
            },
          });
        }
      });
    }

    // Handle Pricing Source if passed
    if (dto.pricingSource !== undefined) {
      await this.prisma.productPricingSource.upsert({
        where: { productId: id },
        create: {
          productId: id,
          sourceType: dto.pricingSource.sourceType || 'GOOGLE_SHEETS',
          spreadsheetId: dto.pricingSource.spreadsheetId,
          worksheetName: dto.pricingSource.worksheetName,
          apiKey: dto.pricingSource.apiKey,
          columnMapping: dto.pricingSource.columnMapping as any,
        },
        update: {
          sourceType: dto.pricingSource.sourceType || 'GOOGLE_SHEETS',
          spreadsheetId: dto.pricingSource.spreadsheetId,
          worksheetName: dto.pricingSource.worksheetName,
          apiKey: dto.pricingSource.apiKey,
          columnMapping: dto.pricingSource.columnMapping as any,
        },
      });
    }

    await this.auditService.log({
      actorId,
      action: 'PRODUCT_UPDATED',
      entity: 'Product',
      entityId: id,
      previousState: current,
      newState: updated,
    });

    return this.getProductById(id);
  }

  async duplicateProduct(id: string, actorId?: string) {
    const source: any = await this.getProductById(id);
    const timestamp = Date.now().toString().slice(-4);
    const newSku = `${source.sku}-COPY-${timestamp}`;
    const newSlug = `${source.slug}-copy-${timestamp}`;
    const newName = `${source.name} (Copy)`;

    const duplicated = await this.prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          categoryId: source.categoryId,
          name: newName,
          slug: newSlug,
          sku: newSku,
          description: source.description,
          status: ProductStatusDto.DRAFT as any,
          pricingModel: source.pricingModel,
          basePrice: source.basePrice,
          minQuantity: source.minQuantity,
          maxQuantity: source.maxQuantity,
          productionDays: source.productionDays,
          sortOrder: (source.sortOrder || 0) + 1,
          isFeatured: false,
          tags: source.tags,
          seoTitle: source.seoTitle,
          seoDescription: source.seoDescription,
          isStudioConfigured: true,
          configVersion: 1,
          artworkRequirement: source.artworkRequirement,
          artworkPrice: source.artworkPrice,
          artworkQualityVerification: source.artworkQualityVerification,
          minimumArtworkMegapixels: source.minimumArtworkMegapixels,
          artworkFileFormats: source.artworkFileFormats,
          maxArtworkFileSizeMb: source.maxArtworkFileSizeMb,
          designServiceFee: source.designServiceFee,
          referenceImageRequirement: source.referenceImageRequirement,
          designServiceRequirement: source.designServiceRequirement,
          designServicePrice: source.designServicePrice,
        },
      });

      // Duplicate Images
      for (const img of source.images || []) {
        await tx.productImage.create({
          data: {
            productId: created.id,
            url: img.url,
            storageKey: img.storageKey,
            altText: img.altText,
            caption: img.caption,
            sortOrder: img.sortOrder,
            isPrimary: img.isPrimary,
          },
        });
      }

      // Duplicate Option Groups & Options
      for (const g of source.optionGroups || []) {
        const createdGroup = await tx.productOptionGroup.create({
          data: {
            productId: created.id,
            name: g.name,
            code: g.code,
            inputType: g.inputType,
            description: g.description,
            isRequired: g.isRequired,
            isCustomerVisible: g.isCustomerVisible,
            sortOrder: g.sortOrder,
            isActive: g.isActive,
          },
        });

        for (const opt of g.options || []) {
          await tx.productOption.create({
            data: {
              groupId: createdGroup.id,
              label: opt.label,
              value: opt.value,
              priceModifierType: opt.priceModifierType,
              priceModifier: opt.priceModifier,
              sortOrder: opt.sortOrder,
              isDefault: opt.isDefault,
              isActive: opt.isActive,
              fileCount: opt.fileCount,
              fileSlotLabels: opt.fileSlotLabels,
              minMegapixels: opt.minMegapixels,
              imageUrl: opt.imageUrl || null,
            },
          });
        }
      }

      // Duplicate Configuration Rules
      for (const r of source.configurationRules || []) {
        await tx.productConfigurationRule.create({
          data: {
            productId: created.id,
            name: r.name,
            conditionGroupCode: r.conditionGroupCode,
            conditionOperator: r.conditionOperator,
            conditionOptionValue: r.conditionOptionValue,
            actionType: r.actionType,
            targetGroupCode: r.targetGroupCode,
            targetOptionValue: r.targetOptionValue,
            actionPayload: r.actionPayload as any,
            isActive: r.isActive,
          },
        });
      }

      // Duplicate Pricing Source if present
      if (source.pricingSource) {
        await tx.productPricingSource.create({
          data: {
            productId: created.id,
            sourceType: source.pricingSource.sourceType,
            spreadsheetId: source.pricingSource.spreadsheetId,
            worksheetName: source.pricingSource.worksheetName,
            apiKey: source.pricingSource.apiKey,
            columnMapping: source.pricingSource.columnMapping as any,
          },
        });
      }

      return created;
    });

    await this.auditService.log({
      actorId,
      action: 'PRODUCT_DUPLICATED',
      entity: 'Product',
      entityId: duplicated.id,
      newState: duplicated,
      reason: `Cloned from product ID: ${id}`,
    });

    return this.getProductById(duplicated.id);
  }

  async publishProduct(id: string, actorId?: string) {
    const product = await this.getProductById(id);

    const errors: string[] = [];
    if (!product.name || product.name.trim() === '') {
      errors.push('Product name is required.');
    }
    if (!product.categoryId) {
      errors.push('Product must belong to a valid category.');
    }
    if (Number(product.basePrice) < 0) {
      errors.push('Base price cannot be negative.');
    }

    // Validate combination pricing matrices
    const matrices = (product as any).pricingMatrices || [];
    const hasCombinationMatrices = matrices.some((m: any) => {
      const c = (m.attributeCombination as any) || {};
      const keys = Object.keys(c).filter(
        (k) =>
          ![
            'discountPercent',
            'label',
            'offerName',
            'isExcluded',
            'status',
            'exclusionReason',
            'type',
            'isBasePrice',
            'price',
            'totalPrice',
            'quantity',
          ].includes(k),
      );
      return keys.length > 0;
    });

    const hasBasePrice = Number(product.basePrice) > 0;
    const isBaseOnly = product.pricingModel === 'BASE_ONLY';

    if (hasCombinationMatrices) {
      if (matrices.length === 0 && !hasBasePrice) {
        errors.push('At least one valid combination quantity-price entry is required before publishing.');
      } else if (matrices.length > 0) {
        const comboMap = new Map<string, any[]>();
        for (const m of matrices) {
          const c = (m.attributeCombination as any) || {};
          const keys = Object.keys(c)
            .filter(
              (k) =>
                ![
                  'discountPercent',
                  'label',
                  'offerName',
                  'isExcluded',
                  'status',
                  'exclusionReason',
                  'type',
                  'isBasePrice',
                  'price',
                  'totalPrice',
                  'quantity',
                ].includes(k),
            )
            .sort();
          const comboKey = keys.map((k) => `${k}=${c[k]}`).join('|') || 'base';
          const list = comboMap.get(comboKey) || [];
          list.push(m);
          comboMap.set(comboKey, list);
        }

        for (const [comboKey, entries] of comboMap.entries()) {
          const isExcluded = entries.some((e) => {
            const c = (e.attributeCombination as any) || {};
            return c.isExcluded === true || c.status === 'EXCLUDED';
          });
          if (isExcluded) continue;

          const validEntries = entries.filter((e) => {
            const c = (e.attributeCombination as any) || {};
            const exactPrice = Number(c.price ?? c.totalPrice ?? Number(e.unitPrice || 0) * Number(e.minQty || 0));
            return Number(e.minQty) > 0 && exactPrice > 0;
          });

          if (validEntries.length === 0) {
            errors.push(`Combination "${comboKey}" has no valid quantity-price entries.`);
          }

          const qSet = new Set<number>();
          for (const e of entries) {
            if (qSet.has(e.minQty)) {
              errors.push(`Duplicate quantity ${e.minQty} detected in combination "${comboKey}".`);
            }
            qSet.add(e.minQty);
          }
        }
      }
    }

    if (errors.length > 0) {
      throw new BadRequestException({
        message: 'Cannot publish product due to validation failures',
        errors,
      });
    }

    const updated = await this.prisma.product.update({
      where: { id },
      data: {
        status: ProductStatusDto.PUBLISHED as any,
        isActive: true,
      },
    });

    await this.auditService.log({
      actorId,
      action: 'PRODUCT_PUBLISHED',
      entity: 'Product',
      entityId: id,
      previousState: { status: product.status },
      newState: { status: ProductStatusDto.PUBLISHED },
    });

    return updated;
  }

  async archiveProduct(id: string, actorId?: string) {
    const product = await this.getProductById(id);

    const updated = await this.prisma.product.update({
      where: { id },
      data: {
        status: ProductStatusDto.ARCHIVED as any,
        isActive: false,
      },
    });

    await this.auditService.log({
      actorId,
      action: 'PRODUCT_ARCHIVED',
      entity: 'Product',
      entityId: id,
      previousState: { status: product.status },
      newState: { status: ProductStatusDto.ARCHIVED },
    });

    return updated;
  }

  async toggleFeatured(id: string, actorId?: string) {
    const product = await this.getProductById(id);
    const updated = await this.prisma.product.update({
      where: { id },
      data: {
        isFeatured: !product.isFeatured,
      },
    });

    await this.auditService.log({
      actorId,
      action: updated.isFeatured ? 'PRODUCT_FEATURED' : 'PRODUCT_UNFEATURED',
      entity: 'Product',
      entityId: id,
      previousState: { isFeatured: product.isFeatured },
      newState: { isFeatured: updated.isFeatured },
    });

    return updated;
  }

  async deleteProduct(id: string, actorId?: string) {
    const product = await this.getProductById(id);

    const orderItemCount = await this.prisma.orderItem.count({
      where: { productId: id },
    });

    if (orderItemCount > 0) {
      return this.archiveProduct(id, actorId);
    }

    await this.prisma.product.delete({ where: { id } });

    await this.auditService.log({
      actorId,
      action: 'PRODUCT_DELETED',
      entity: 'Product',
      entityId: id,
      previousState: product,
    });

    return { success: true, message: `Product '${product.name}' deleted successfully` };
  }

  // ==========================================
  // REUSABLE OPTION GROUPS (LIBRARY) MANAGEMENT
  // ==========================================

  async listReusableGroups() {
    const groups = await this.prisma.reusableOptionGroup.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });

    const productGroups = await this.prisma.productOptionGroup.findMany({
      select: {
        id: true,
        productId: true,
        reusableGroupId: true,
        code: true,
        product: {
          select: { id: true, name: true, sku: true },
        },
      },
    });

    return groups.map((group) => {
      const attached = productGroups.filter(
        (pg) => pg.reusableGroupId === group.id || pg.code === group.code,
      );
      const uniqueProductMap = new Map<string, { id: string; name: string; sku: string }>();
      attached.forEach((pg) => {
        if (pg.product) {
          uniqueProductMap.set(pg.productId, pg.product);
        }
      });
      const mappedProducts = Array.from(uniqueProductMap.values());

      return {
        ...group,
        mappedProductsCount: mappedProducts.length,
        mappedProducts,
      };
    });
  }

  async getReusableGroupById(id: string) {
    const group = await this.prisma.reusableOptionGroup.findUnique({
      where: { id },
    });
    if (!group) {
      throw new NotFoundException(`Reusable option group '${id}' not found`);
    }

    const productGroups = await this.prisma.productOptionGroup.findMany({
      where: {
        OR: [{ reusableGroupId: id }, { code: group.code }],
      },
      select: {
        id: true,
        productId: true,
        product: {
          select: { id: true, name: true, sku: true },
        },
      },
    });

    const uniqueProductMap = new Map<string, { id: string; name: string; sku: string }>();
    productGroups.forEach((pg) => {
      if (pg.product) {
        uniqueProductMap.set(pg.productId, pg.product);
      }
    });
    const mappedProducts = Array.from(uniqueProductMap.values());

    return {
      ...group,
      mappedProductsCount: mappedProducts.length,
      mappedProducts,
    };
  }

  async createReusableGroup(dto: CreateReusableOptionGroupDto, actorId?: string) {
    const existing = await this.prisma.reusableOptionGroup.findFirst({
      where: { code: dto.code },
    });
    if (existing) {
      throw new ConflictException(`Reusable group code '${dto.code}' already exists`);
    }

    const group = await this.prisma.reusableOptionGroup.create({
      data: {
        name: dto.name,
        code: dto.code,
        inputType: dto.inputType || 'SELECT',
        description: dto.description,
        defaultOptions: dto.defaultOptions || [],
        metadata: dto.metadata || {},
        sortOrder: dto.sortOrder ?? 0,
        enableAdditionalPricing: Boolean(dto.enableAdditionalPricing),
        selectionBehavior: dto.selectionBehavior || 'SINGLE',
        isActive: dto.isActive ?? true,
      },
    });

    await this.auditService.log({
      actorId,
      action: 'REUSABLE_OPTION_GROUP_CREATED',
      entity: 'ReusableOptionGroup',
      entityId: group.id,
      newState: group,
    });

    return group;
  }

  async updateReusableGroup(id: string, dto: UpdateReusableOptionGroupDto, actorId?: string) {
    const group = await this.getReusableGroupById(id);

    if (dto.code && dto.code !== group.code) {
      const existing = await this.prisma.reusableOptionGroup.findFirst({
        where: { code: dto.code, NOT: { id } },
      });
      if (existing) {
        throw new ConflictException(`Reusable group code '${dto.code}' already exists`);
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      // 1. Update master reusable group in library
      const master = await tx.reusableOptionGroup.update({
        where: { id },
        data: {
          ...(dto.name !== undefined && { name: dto.name }),
          ...(dto.code !== undefined && { code: dto.code }),
          ...(dto.inputType !== undefined && { inputType: dto.inputType }),
          ...(dto.description !== undefined && { description: dto.description }),
          ...(dto.defaultOptions !== undefined && { defaultOptions: dto.defaultOptions }),
          ...(dto.metadata !== undefined && { metadata: dto.metadata }),
          ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
          ...(dto.enableAdditionalPricing !== undefined && { enableAdditionalPricing: dto.enableAdditionalPricing }),
          ...(dto.selectionBehavior !== undefined && { selectionBehavior: dto.selectionBehavior }),
          ...(dto.isActive !== undefined && { isActive: dto.isActive }),
        },
      });

      // 2. Cascade changes to all product option groups across all products
      const attachedProductGroups = await tx.productOptionGroup.findMany({
        where: {
          OR: [{ reusableGroupId: id }, { code: group.code }],
        },
        include: {
          options: true,
        },
      });

      const nextName = dto.name !== undefined ? dto.name : group.name;
      const nextCode = dto.code !== undefined ? dto.code : group.code;
      const nextInputType = dto.inputType !== undefined ? dto.inputType : group.inputType;
      const nextDescription = dto.description !== undefined ? dto.description : group.description;
      const nextIsActive = dto.isActive !== undefined ? dto.isActive : group.isActive;

      for (const prodGrp of attachedProductGroups) {
        // Update product group metadata
        await tx.productOptionGroup.update({
          where: { id: prodGrp.id },
          data: {
            reusableGroupId: id,
            name: nextName,
            code: nextCode,
            inputType: nextInputType,
            description: nextDescription,
            enableAdditionalPricing: dto.enableAdditionalPricing !== undefined ? dto.enableAdditionalPricing : prodGrp.enableAdditionalPricing,
            selectionBehavior: dto.selectionBehavior !== undefined ? dto.selectionBehavior : prodGrp.selectionBehavior,
            isActive: nextIsActive,
          },
        });

        // If code changed, cascade to configuration rules in this product
        if (dto.code && dto.code !== group.code) {
          await tx.productConfigurationRule.updateMany({
            where: { productId: prodGrp.productId, conditionGroupCode: group.code },
            data: { conditionGroupCode: dto.code },
          });
          await tx.productConfigurationRule.updateMany({
            where: { productId: prodGrp.productId, targetGroupCode: group.code },
            data: { targetGroupCode: dto.code },
          });
          await tx.productAdditionalPricing.updateMany({
            where: { productId: prodGrp.productId, groupCode: group.code },
            data: { groupCode: dto.code },
          });
        }

        // If defaultOptions are updated, synchronize product options while preserving product overrides
        if (dto.defaultOptions && Array.isArray(dto.defaultOptions)) {
          const newOpts: any[] = dto.defaultOptions;
          const existingOptsMap = new Map(prodGrp.options.map((o) => [o.value, o]));

          // Delete existing options
          await tx.productOption.deleteMany({
            where: { groupId: prodGrp.id },
          });

          // Re-create synchronized options
          for (let i = 0; i < newOpts.length; i++) {
            const rawOpt = newOpts[i];
            const existing = existingOptsMap.get(rawOpt.value);

            await tx.productOption.create({
              data: {
                groupId: prodGrp.id,
                label: rawOpt.label || existing?.label || rawOpt.value,
                value: rawOpt.value,
                priceModifierType: existing?.priceModifierType || 'FIXED',
                priceModifier: existing?.priceModifier || 0,
                sortOrder: rawOpt.sortOrder !== undefined ? rawOpt.sortOrder : i,
                isDefault: rawOpt.isDefault !== undefined ? rawOpt.isDefault : (existing?.isDefault ?? i === 0),
                isActive: rawOpt.isActive !== undefined ? rawOpt.isActive : (existing?.isActive ?? true),
                fileCount: existing?.fileCount || 0,
                fileSlotLabels: existing?.fileSlotLabels || [],
                minMegapixels: existing?.minMegapixels || null,
                imageUrl: rawOpt.imageUrl !== undefined ? (rawOpt.imageUrl || null) : (existing?.imageUrl || null),
              },
            });
          }
        }
      }

      return {
        ...master,
        affectedProductsCount: attachedProductGroups.length,
      };
    });

    await this.auditService.log({
      actorId,
      action: 'REUSABLE_OPTION_GROUP_UPDATED',
      entity: 'ReusableOptionGroup',
      entityId: updated.id,
      previousState: group,
      newState: updated,
      reason: `Updated master reusable group and synchronized across ${updated.affectedProductsCount} product(s)`,
    });

    return updated;
  }

  async deleteReusableGroup(id: string, actorId?: string) {
    const group = await this.getReusableGroupById(id);

    // Find all attached product option groups across all products
    const attachedProductGroups = await this.prisma.productOptionGroup.findMany({
      where: {
        OR: [{ reusableGroupId: id }, { code: group.code }],
      },
      include: {
        product: {
          select: { id: true, name: true, sku: true },
        },
      },
    });

    const uniqueProductMap = new Map<string, { id: string; name: string; sku: string }>();
    attachedProductGroups.forEach((pg) => {
      if (pg.product) {
        uniqueProductMap.set(pg.productId, pg.product);
      }
    });
    const mappedProducts = Array.from(uniqueProductMap.values());

    // STRICT RULE: If group is mapped to any products, it CANNOT be deleted
    if (mappedProducts.length > 0) {
      const productNames = mappedProducts
        .slice(0, 3)
        .map((p) => `"${p.name}"`)
        .join(', ');
      const moreText =
        mappedProducts.length > 3
          ? ` and ${mappedProducts.length - 3} other product(s)`
          : '';
      throw new BadRequestException(
        `Cannot delete Option Group '${group.name}': it is actively mapped to ${mappedProducts.length} product(s) (${productNames}${moreText}). Please remove or unmap this option group from the affected products before deleting.`,
      );
    }

    await this.prisma.$transaction(async (tx) => {
      // Delete the reusable group from master library
      await tx.reusableOptionGroup.delete({
        where: { id },
      });
    });

    await this.auditService.log({
      actorId,
      action: 'REUSABLE_OPTION_GROUP_DELETED',
      entity: 'ReusableOptionGroup',
      entityId: id,
      previousState: group,
      reason: `Deleted unused master reusable group '${group.name}' from library`,
    });

    return {
      success: true,
      affectedProductsCount: 0,
      message: `Option Group '${group.name}' removed from library successfully.`,
    };
  }

  // ==========================================
  // PRODUCT OPTION GROUPS MANAGEMENT
  // ==========================================

  async addOptionGroup(productId: string, dto: CreateProductOptionGroupDto, actorId?: string) {
    await this.getProductById(productId);

    const existing = await this.prisma.productOptionGroup.findFirst({
      where: { productId, code: dto.code },
    });
    if (existing) {
      throw new ConflictException(`Option group code '${dto.code}' already exists for this product`);
    }

    const group = await this.prisma.$transaction(async (tx) => {
      const created = await tx.productOptionGroup.create({
        data: {
          productId,
          reusableGroupId: dto.reusableGroupId || null,
          name: dto.name,
          code: dto.code,
          inputType: dto.inputType || 'SELECT',
          description: dto.description,
          isRequired: dto.isRequired ?? true,
          isCustomerVisible: dto.isCustomerVisible ?? true,
          sortOrder: dto.sortOrder ?? 0,
          enableAdditionalPricing: Boolean(dto.enableAdditionalPricing),
          isActive: dto.isActive ?? true,
        },
      });

      if (dto.options && dto.options.length > 0) {
        for (let i = 0; i < dto.options.length; i++) {
          const opt = dto.options[i];
          await tx.productOption.create({
            data: {
              groupId: created.id,
              label: opt.label,
              value: opt.value,
              priceModifierType: opt.priceModifierType || 'FIXED',
              priceModifier: opt.priceModifier || 0,
              sortOrder: opt.sortOrder ?? i,
              isDefault: opt.isDefault ?? i === 0,
              isActive: opt.isActive ?? true,
              fileCount: opt.fileCount,
              fileSlotLabels: opt.fileSlotLabels || [],
              minMegapixels: opt.minMegapixels,
              imageUrl: opt.imageUrl || null,
            },
          });
        }
      }

      return created;
    });

    await this.auditService.log({
      actorId,
      action: 'OPTION_GROUP_CREATED',
      entity: 'ProductOptionGroup',
      entityId: group.id,
      newState: group,
    });

    return this.prisma.productOptionGroup.findUnique({
      where: { id: group.id },
      include: { options: { orderBy: { sortOrder: 'asc' } } },
    });
  }

  async updateOptionGroup(groupId: string, dto: UpdateProductOptionGroupDto, actorId?: string) {
    const current = await this.prisma.productOptionGroup.findUnique({ where: { id: groupId } });
    if (!current) {
      throw new NotFoundException(`Option group with ID '${groupId}' not found`);
    }

    if (dto.code && dto.code !== current.code) {
      const existing = await this.prisma.productOptionGroup.findFirst({
        where: { productId: current.productId, code: dto.code },
      });
      if (existing) {
        throw new ConflictException(`Option group code '${dto.code}' already exists for this product`);
      }
    }

    const updated = await this.prisma.productOptionGroup.update({
      where: { id: groupId },
      data: {
        name: dto.name,
        code: dto.code,
        inputType: dto.inputType,
        description: dto.description,
        isRequired: dto.isRequired,
        isCustomerVisible: dto.isCustomerVisible,
        sortOrder: dto.sortOrder,
        isActive: dto.isActive,
      },
      include: { options: { orderBy: { sortOrder: 'asc' } } },
    });

    await this.auditService.log({
      actorId,
      action: 'OPTION_GROUP_UPDATED',
      entity: 'ProductOptionGroup',
      entityId: groupId,
      previousState: current,
      newState: updated,
    });

    return updated;
  }

  async deleteOptionGroup(groupId: string, actorId?: string) {
    const group = await this.prisma.productOptionGroup.findUnique({ where: { id: groupId } });
    if (!group) {
      throw new NotFoundException(`Option group with ID '${groupId}' not found`);
    }

    await this.prisma.productOption.deleteMany({ where: { groupId } });
    await this.prisma.productOptionGroup.delete({ where: { id: groupId } });

    await this.auditService.log({
      actorId,
      action: 'OPTION_GROUP_DELETED',
      entity: 'ProductOptionGroup',
      entityId: groupId,
      previousState: group,
    });

    return { success: true, message: `Option group '${group.name}' deleted successfully` };
  }

  async reorderOptionGroups(productId: string, orderedGroupIds: string[], actorId?: string) {
    await this.prisma.$transaction(
      orderedGroupIds.map((id, index) =>
        this.prisma.productOptionGroup.update({
          where: { id },
          data: { sortOrder: index },
        }),
      ),
    );

    await this.auditService.log({
      actorId,
      action: 'OPTION_GROUPS_REORDERED',
      entity: 'Product',
      entityId: productId,
    });

    return { success: true, message: 'Option groups reordered' };
  }

  // ==========================================
  // PRODUCT OPTIONS MANAGEMENT
  // ==========================================

  async addOption(groupId: string, dto: CreateProductOptionDto, actorId?: string) {
    const group = await this.prisma.productOptionGroup.findUnique({ where: { id: groupId } });
    if (!group) {
      throw new NotFoundException(`Option group with ID '${groupId}' not found`);
    }

    const option = await this.prisma.productOption.create({
      data: {
        groupId,
        label: dto.label,
        value: dto.value,
        priceModifierType: dto.priceModifierType || 'FIXED',
        priceModifier: dto.priceModifier || 0,
        sortOrder: dto.sortOrder ?? 0,
        isDefault: dto.isDefault ?? false,
        isActive: dto.isActive ?? true,
        fileCount: dto.fileCount,
        fileSlotLabels: dto.fileSlotLabels || [],
        minMegapixels: dto.minMegapixels,
        imageUrl: dto.imageUrl || null,
      },
    });

    await this.auditService.log({
      actorId,
      action: 'PRODUCT_OPTION_CREATED',
      entity: 'ProductOption',
      entityId: option.id,
      newState: option,
    });

    return option;
  }

  async updateOption(optionId: string, dto: UpdateProductOptionDto, actorId?: string) {
    const current = await this.prisma.productOption.findUnique({ where: { id: optionId } });
    if (!current) {
      throw new NotFoundException(`Option with ID '${optionId}' not found`);
    }

    const updated = await this.prisma.productOption.update({
      where: { id: optionId },
      data: {
        label: dto.label,
        value: dto.value,
        priceModifierType: dto.priceModifierType,
        priceModifier: dto.priceModifier,
        sortOrder: dto.sortOrder,
        isDefault: dto.isDefault,
        isActive: dto.isActive,
        fileCount: dto.fileCount,
        fileSlotLabels: dto.fileSlotLabels,
        minMegapixels: dto.minMegapixels,
        imageUrl: dto.imageUrl,
      },
    });

    await this.auditService.log({
      actorId,
      action: 'PRODUCT_OPTION_UPDATED',
      entity: 'ProductOption',
      entityId: optionId,
      previousState: current,
      newState: updated,
    });

    return updated;
  }

  async deleteOption(optionId: string, actorId?: string) {
    const option = await this.prisma.productOption.findUnique({ where: { id: optionId } });
    if (!option) {
      throw new NotFoundException(`Option with ID '${optionId}' not found`);
    }

    await this.prisma.productOption.delete({ where: { id: optionId } });

    await this.auditService.log({
      actorId,
      action: 'PRODUCT_OPTION_DELETED',
      entity: 'ProductOption',
      entityId: optionId,
      previousState: option,
    });

    return { success: true, message: `Option '${option.label}' deleted successfully` };
  }

  async bulkSaveOptions(groupId: string, dto: BulkOptionsDto, actorId?: string) {
    const group = await this.prisma.productOptionGroup.findUnique({ where: { id: groupId } });
    if (!group) {
      throw new NotFoundException(`Option group with ID '${groupId}' not found`);
    }

    const saved = await this.prisma.$transaction(async (tx) => {
      await tx.productOption.deleteMany({ where: { groupId } });

      const created = [];
      for (let i = 0; i < dto.options.length; i++) {
        const opt = dto.options[i];
        const record = await tx.productOption.create({
          data: {
            groupId,
            label: opt.label,
            value: opt.value,
            priceModifierType: opt.priceModifierType || 'FIXED',
            priceModifier: opt.priceModifier || 0,
            sortOrder: opt.sortOrder ?? i,
            isDefault: opt.isDefault ?? i === 0,
            isActive: opt.isActive ?? true,
            fileCount: opt.fileCount,
            fileSlotLabels: opt.fileSlotLabels || [],
            minMegapixels: opt.minMegapixels,
            imageUrl: opt.imageUrl || null,
          },
        });
        created.push(record);
      }
      return created;
    });

    await this.auditService.log({
      actorId,
      action: 'BULK_OPTIONS_SAVED',
      entity: 'ProductOptionGroup',
      entityId: groupId,
      reason: `Bulk saved ${saved.length} options for group ${group.name}`,
    });

    return saved;
  }

  async reorderOptions(groupId: string, orderedOptionIds: string[], actorId?: string) {
    await this.prisma.$transaction(
      orderedOptionIds.map((id, index) =>
        this.prisma.productOption.update({
          where: { id },
          data: { sortOrder: index },
        }),
      ),
    );

    await this.auditService.log({
      actorId,
      action: 'OPTIONS_REORDERED',
      entity: 'ProductOptionGroup',
      entityId: groupId,
    });

    return { success: true, message: 'Options reordered' };
  }

  // ==========================================
  // CONFIGURATION RULES & VALIDATION
  // ==========================================

  private validateRules(rules: CreateProductConfigurationRuleDto[]) {
    // 1. Check for contradictory rules: same condition -> contradictory actions on same target
    const conditionMap = new Map<string, CreateProductConfigurationRuleDto[]>();
    for (const rule of rules) {
      const condKey = `${rule.conditionGroupCode}:${rule.conditionOptionValue}`;
      if (!conditionMap.has(condKey)) {
        conditionMap.set(condKey, []);
      }
      conditionMap.get(condKey)!.push(rule);
    }

    for (const [cond, ruleList] of conditionMap.entries()) {
      const targetActions = new Map<string, string>();
      const chargeActions = new Map<string, string>();

      for (const r of ruleList) {
        if (r.targetGroupCode) {
          const prevAction = targetActions.get(r.targetGroupCode);
          if (
            (prevAction === 'SHOW' && r.actionType === 'HIDE') ||
            (prevAction === 'HIDE' && r.actionType === 'SHOW') ||
            (prevAction === 'REQUIRE' && r.actionType === 'DISABLE')
          ) {
            throw new BadRequestException(
              `Contradictory configuration rule detected for condition '${cond}' on target group '${r.targetGroupCode}': cannot both ${prevAction} and ${r.actionType}`,
            );
          }
          targetActions.set(r.targetGroupCode, r.actionType);
        }

        if (r.actionType === 'APPLY_CHARGE' || r.actionType === 'REMOVE_CHARGE') {
          const payload = (r.actionPayload as any) || {};
          const chargeId = payload.chargeId || r.name;
          if (r.actionType === 'APPLY_CHARGE') {
            if (payload.amount !== undefined && Number(payload.amount) < 0) {
              throw new BadRequestException(`Charge amount for rule '${r.name}' cannot be negative.`);
            }
          }
          const prevChargeAction = chargeActions.get(chargeId);
          if (
            (prevChargeAction === 'APPLY_CHARGE' && r.actionType === 'REMOVE_CHARGE') ||
            (prevChargeAction === 'REMOVE_CHARGE' && r.actionType === 'APPLY_CHARGE')
          ) {
            throw new BadRequestException(
              `Contradictory configuration rule detected for condition '${cond}' on charge '${chargeId}': cannot both APPLY_CHARGE and REMOVE_CHARGE`,
            );
          }
          chargeActions.set(chargeId, r.actionType);
        }
      }
    }

    // 2. Check for circular dependencies: A -> B and B -> A
    const graph = new Map<string, Set<string>>();
    for (const rule of rules) {
      if (rule.targetGroupCode && rule.conditionGroupCode !== rule.targetGroupCode) {
        if (!graph.has(rule.conditionGroupCode)) {
          graph.set(rule.conditionGroupCode, new Set());
        }
        graph.get(rule.conditionGroupCode)!.add(rule.targetGroupCode);
      }
    }

    for (const [source, targets] of graph.entries()) {
      for (const target of targets) {
        if (graph.get(target)?.has(source)) {
          throw new BadRequestException(
            `Circular dependency rule detected between option groups '${source}' and '${target}'`,
          );
        }
      }
    }
  }

  async saveConfigurationRules(productId: string, rules: CreateProductConfigurationRuleDto[], actorId?: string) {
    await this.getProductById(productId);
    this.validateRules(rules);

    const saved = await this.prisma.$transaction(async (tx) => {
      await tx.productConfigurationRule.deleteMany({ where: { productId } });

      const records = [];
      for (let i = 0; i < rules.length; i++) {
        const r = rules[i];
        const record = await tx.productConfigurationRule.create({
          data: {
            productId,
            name: r.name,
            conditionGroupCode: r.conditionGroupCode,
            conditionOperator: r.conditionOperator || 'EQUALS',
            conditionOptionValue: r.conditionOptionValue,
            actionType: r.actionType,
            targetGroupCode: r.targetGroupCode,
            targetOptionValue: r.targetOptionValue,
            actionPayload: r.actionPayload as any,
            isActive: r.isActive ?? true,
          },
        });
        records.push(record);
      }
      return records;
    });

    await this.auditService.log({
      actorId,
      action: 'CONFIGURATION_RULES_SAVED',
      entity: 'Product',
      entityId: productId,
      reason: `Saved ${saved.length} configuration rules`,
    });

    return saved;
  }

  async deleteConfigurationRule(ruleId: string, actorId?: string) {
    const rule = await this.prisma.productConfigurationRule.findUnique({ where: { id: ruleId } });
    if (!rule) {
      throw new NotFoundException(`Configuration rule with ID '${ruleId}' not found`);
    }

    await this.prisma.productConfigurationRule.delete({ where: { id: ruleId } });

    await this.auditService.log({
      actorId,
      action: 'CONFIGURATION_RULE_DELETED',
      entity: 'ProductConfigurationRule',
      entityId: ruleId,
      previousState: rule,
    });

    return { success: true, message: `Rule '${rule.name}' deleted successfully` };
  }

  // ==========================================
  // PRICING SOURCE & GOOGLE SHEETS SYNC
  // ==========================================

  async configurePricingSource(productId: string, dto: ConfigurePricingSourceDto, actorId?: string) {
    await this.getProductById(productId);

    const pricingSource = await this.prisma.productPricingSource.upsert({
      where: { productId },
      create: {
        productId,
        sourceType: dto.sourceType || 'GOOGLE_SHEETS',
        spreadsheetId: dto.spreadsheetId,
        worksheetName: dto.worksheetName,
        apiKey: dto.apiKey,
        columnMapping: dto.columnMapping as any,
      },
      update: {
        sourceType: dto.sourceType || 'GOOGLE_SHEETS',
        spreadsheetId: dto.spreadsheetId,
        worksheetName: dto.worksheetName,
        apiKey: dto.apiKey,
        columnMapping: dto.columnMapping as any,
      },
    });

    await this.auditService.log({
      actorId,
      action: 'PRICING_SOURCE_CONFIGURED',
      entity: 'ProductPricingSource',
      entityId: pricingSource.id,
      newState: pricingSource,
    });

    return pricingSource;
  }

  async syncPricingSheet(productId: string, dto: SyncPricingSheetDto, actorId?: string) {
    const product: any = await this.getProductById(productId);
    let pricingSource = product.pricingSource;

    if (!pricingSource) {
      pricingSource = await this.prisma.productPricingSource.create({
        data: {
          productId,
          sourceType: 'GOOGLE_SHEETS',
          spreadsheetId: dto.spreadsheetId || null,
          worksheetName: dto.worksheetName || null,
        },
      });
    }

    const errors: string[] = [];
    const rows = dto.manualRows || [];

    // Validation of rows
    const seenTiers = new Set<string>();
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (!row.minQty || row.minQty < 1) {
        errors.push(`Row ${i + 1}: minQty must be >= 1`);
      }
      if (!row.maxQty || row.maxQty < row.minQty) {
        errors.push(`Row ${i + 1}: maxQty must be >= minQty`);
      }
      if (row.unitPrice === undefined || row.unitPrice <= 0) {
        errors.push(`Row ${i + 1}: unitPrice must be greater than 0`);
      }
      const comboKey = `${JSON.stringify(row.combination || {})}-${row.minQty}-${row.maxQty}`;
      if (seenTiers.has(comboKey)) {
        errors.push(`Row ${i + 1}: Duplicate quantity tier [${row.minQty} - ${row.maxQty}] for combination`);
      }
      seenTiers.add(comboKey);
    }

    const status = errors.length === 0 ? 'SUCCESS' : 'FAILED';
    const message =
      status === 'SUCCESS'
        ? `Successfully synchronized ${rows.length} pricing matrix tiers`
        : `Synchronization failed with ${errors.length} validation errors`;

    // Write Sync Log
    const syncLog = await this.prisma.productPricingSyncLog.create({
      data: {
        pricingSourceId: pricingSource.id,
        status,
        recordsParsed: rows.length,
        recordsImported: status === 'SUCCESS' ? rows.length : 0,
        errorMessage: errors.length > 0 ? errors.join('; ') : null,
        errorDetails: errors.length > 0 ? (errors as any) : Prisma.JsonNull,
        triggeredBy: actorId,
      },
    });

    if (status === 'SUCCESS' && rows.length > 0) {
      await this.prisma.$transaction(async (tx) => {
        await tx.pricingMatrix.deleteMany({ where: { productId } });

        for (const row of rows) {
          await tx.pricingMatrix.create({
            data: {
              productId,
              minQty: row.minQty,
              maxQty: row.maxQty,
              unitPrice: new Prisma.Decimal(row.unitPrice),
              attributeCombination: row.combination || {},
            },
          });
        }

        await tx.productPricingSource.update({
          where: { id: pricingSource.id },
          data: {
            lastSyncAt: new Date(),
            syncStatus: status,
            syncRowCount: rows.length,
            syncMessage: message,
          },
        });
      });
    }

    if (status === 'FAILED') {
      throw new BadRequestException({
        message,
        errors,
        syncLogId: syncLog.id,
      });
    }

    await this.auditService.log({
      actorId,
      action: 'PRICING_SYNC_EXECUTED',
      entity: 'ProductPricingSyncLog',
      entityId: syncLog.id,
      newState: { status, rows: rows.length },
    });

    return {
      status,
      message,
      syncedRows: rows.length,
      syncLogId: syncLog.id,
      lastSyncedAt: new Date(),
    };
  }

  async getPricingSyncLogs(productId: string) {
    const product: any = await this.getProductById(productId);
    if (!product.pricingSource) {
      return [];
    }

    return this.prisma.productPricingSyncLog.findMany({
      where: { pricingSourceId: product.pricingSource.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
  }

  // ==========================================
  // PRODUCT IMAGES MANAGEMENT & UPLOADS
  // ==========================================

  async uploadProductImage(
    productId: string,
    file: Express.Multer.File,
    metadata?: { altText?: string; caption?: string; isPrimary?: boolean },
    actorId?: string,
  ) {
    const product = await this.getProductById(productId);
    const uploadRes = await this.storageService.uploadFile(file, 'products', {
      validationProfile: 'media',
      maxFileSizeBytes: 100 * 1024 * 1024,
    });
    const relativeUrl = uploadRes.fileUrl;

    try {
      return await this.prisma.$transaction(async (tx) => {
        if (metadata?.isPrimary) {
          await tx.productImage.updateMany({
            where: { productId },
            data: { isPrimary: false },
          });
        }

        const count = await tx.productImage.count({ where: { productId } });
        const isPrimary = metadata?.isPrimary || count === 0;

        const image = await tx.productImage.create({
          data: {
            productId,
            url: relativeUrl,
            storageKey: uploadRes.storageKey,
            altText: metadata?.altText || product.name,
            caption: metadata?.caption,
            sortOrder: count,
            isPrimary,
          },
        });

        await this.auditService.log({
          actorId,
          action: 'PRODUCT_IMAGE_UPLOADED',
          entity: 'ProductImage',
          entityId: image.id,
          newState: image,
        });

        return image;
      });
    } catch (dbErr) {
      await this.storageService.deleteIfManagedS3Reference(uploadRes.storageKey);
      throw dbErr;
    }
  }

  async addProductImage(productId: string, dto: CreateProductImageDto, actorId?: string) {
    const product = await this.getProductById(productId);

    return this.prisma.$transaction(async (tx) => {
      if (dto.isPrimary) {
        await tx.productImage.updateMany({
          where: { productId },
          data: { isPrimary: false },
        });
      }

      const count = await tx.productImage.count({ where: { productId } });
      const isPrimary = dto.isPrimary || count === 0;

      const image = await tx.productImage.create({
        data: {
          productId,
          url: dto.url,
          storageKey: dto.storageKey,
          altText: dto.altText || product.name,
          caption: dto.caption,
          sortOrder: dto.sortOrder ?? count,
          isPrimary,
        },
      });

      await this.auditService.log({
        actorId,
        action: 'PRODUCT_IMAGE_ADDED',
        entity: 'ProductImage',
        entityId: image.id,
        newState: image,
      });

      return image;
    });
  }

  async setPrimaryImage(productId: string, imageId: string, actorId?: string) {
    const image = await this.prisma.productImage.findUnique({ where: { id: imageId } });
    if (!image || image.productId !== productId) {
      throw new NotFoundException(`Image with ID '${imageId}' not found on this product`);
    }

    await this.prisma.$transaction([
      this.prisma.productImage.updateMany({
        where: { productId },
        data: { isPrimary: false },
      }),
      this.prisma.productImage.update({
        where: { id: imageId },
        data: { isPrimary: true },
      }),
    ]);

    await this.auditService.log({
      actorId,
      action: 'PRIMARY_IMAGE_SET',
      entity: 'ProductImage',
      entityId: imageId,
      reason: `Set as primary image for product ${productId}`,
    });

    return { success: true, message: 'Primary image updated' };
  }

  async deleteProductImage(productId: string, imageId: string, actorId?: string) {
    const image = await this.prisma.productImage.findUnique({ where: { id: imageId } });
    if (!image || image.productId !== productId) {
      throw new NotFoundException(`Image not found on product`);
    }

    await this.prisma.productImage.delete({ where: { id: imageId } });

    if (image.isPrimary) {
      const nextImg = await this.prisma.productImage.findFirst({
        where: { productId },
        orderBy: { sortOrder: 'asc' },
      });
      if (nextImg) {
        await this.prisma.productImage.update({
          where: { id: nextImg.id },
          data: { isPrimary: true },
        });
      }
    }

    const s3Ref = image.storageKey || image.url;
    const s3Key = this.storageService.extractS3Key(s3Ref);
    if (s3Key) {
      const remainingRefs = await this.prisma.productImage.count({
        where: {
          OR: [{ storageKey: s3Key }, { url: this.storageService.buildStableMediaUrl(s3Key) }],
        },
      });
      if (remainingRefs === 0) {
        await this.storageService.deleteIfManagedS3Reference(s3Key);
      }
    }

    await this.auditService.log({
      actorId,
      action: 'PRODUCT_IMAGE_DELETED',
      entity: 'ProductImage',
      entityId: imageId,
      previousState: image,
    });

    return { success: true, message: 'Image deleted successfully' };
  }

  async reorderImages(productId: string, orderedImageIds: string[], actorId?: string) {
    await this.prisma.$transaction(
      orderedImageIds.map((id, index) =>
        this.prisma.productImage.update({
          where: { id },
          data: { sortOrder: index },
        }),
      ),
    );

    await this.auditService.log({
      actorId,
      action: 'PRODUCT_IMAGES_REORDERED',
      entity: 'Product',
      entityId: productId,
    });

    return { success: true, message: 'Image ordering updated' };
  }

  // ==========================================
  // INVENTORY & RAW MATERIALS MANAGEMENT
  // ==========================================

  async listInventoryItems(query?: { category?: string; search?: string; lowStockOnly?: boolean }) {
    const where: Prisma.InventoryItemWhereInput = {
      ...(query?.category ? { category: query.category as any } : {}),
      ...(query?.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { sku: { contains: query.search, mode: 'insensitive' } },
              { location: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const items = await this.prisma.inventoryItem.findMany({
      where,
      include: {
        movements: {
          take: 5,
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { name: 'asc' },
    });

    if (query?.lowStockOnly) {
      return items.filter((item) => Number(item.currentStock) <= Number(item.minStockThreshold));
    }

    return items;
  }

  async createInventoryItem(dto: CreateInventoryItemDto, actorId?: string) {
    const existing = await this.prisma.inventoryItem.findUnique({
      where: { sku: dto.sku },
    });
    if (existing) {
      throw new ConflictException(`Inventory SKU '${dto.sku}' already exists`);
    }

    const item = await this.prisma.$transaction(async (tx) => {
      const created = await tx.inventoryItem.create({
        data: {
          name: dto.name,
          sku: dto.sku,
          category: dto.category as any,
          unit: dto.unit,
          currentStock: dto.currentStock,
          minStockThreshold: dto.minStockThreshold || 100,
          costPerUnit: dto.costPerUnit || 0,
          location: dto.location,
          notes: dto.notes,
        },
      });

      if (dto.currentStock > 0) {
        await tx.stockMovement.create({
          data: {
            inventoryItemId: created.id,
            type: 'STOCK_IN',
            quantity: dto.currentStock,
            balanceAfter: dto.currentStock,
            referenceType: 'INITIAL_COUNT',
            notes: 'Initial inventory setup',
            performedById: actorId,
          },
        });
      }

      return created;
    });

    await this.auditService.log({
      actorId,
      action: 'INVENTORY_ITEM_CREATED',
      entity: 'InventoryItem',
      entityId: item.id,
      newState: item,
    });

    return item;
  }

  async updateInventoryItem(id: string, dto: UpdateInventoryItemDto, actorId?: string) {
    const current = await this.prisma.inventoryItem.findUnique({ where: { id } });
    if (!current) {
      throw new NotFoundException(`Inventory item with ID '${id}' not found`);
    }

    const updated = await this.prisma.inventoryItem.update({
      where: { id },
      data: {
        name: dto.name,
        sku: dto.sku,
        category: dto.category as any,
        unit: dto.unit,
        minStockThreshold: dto.minStockThreshold,
        costPerUnit: dto.costPerUnit,
        location: dto.location,
        notes: dto.notes,
        isActive: dto.isActive,
      },
    });

    await this.auditService.log({
      actorId,
      action: 'INVENTORY_ITEM_UPDATED',
      entity: 'InventoryItem',
      entityId: id,
      previousState: current,
      newState: updated,
    });

    return updated;
  }

  async recordStockMovement(itemId: string, dto: RecordStockMovementDto, actorId?: string) {
    const item = await this.prisma.inventoryItem.findUnique({ where: { id: itemId } });
    if (!item) {
      throw new NotFoundException(`Inventory item with ID '${itemId}' not found`);
    }

    const currentQty = Number(item.currentStock);
    const movementQty = Number(dto.quantity);
    let newBalance = currentQty;

    if (dto.type === 'STOCK_IN' || dto.type === 'RETURN') {
      newBalance = currentQty + movementQty;
    } else if (dto.type === 'CONSUMPTION' || dto.type === 'RELEASE') {
      if (currentQty < movementQty) {
        throw new BadRequestException(
          `Insufficient stock. Available: ${currentQty} ${item.unit}, Requested: ${movementQty} ${item.unit}`,
        );
      }
      newBalance = currentQty - movementQty;
    } else if (dto.type === 'ADJUSTMENT') {
      newBalance = movementQty;
    }

    const movement = await this.prisma.$transaction(async (tx) => {
      await tx.inventoryItem.update({
        where: { id: itemId },
        data: { currentStock: newBalance },
      });

      return tx.stockMovement.create({
        data: {
          inventoryItemId: itemId,
          type: dto.type as any,
          quantity: movementQty,
          balanceAfter: newBalance,
          referenceType: dto.referenceType || 'MANUAL_AUDIT',
          referenceId: dto.referenceId,
          notes: dto.notes,
          performedById: actorId,
        },
      });
    });

    await this.auditService.log({
      actorId,
      action: 'STOCK_MOVEMENT_RECORDED',
      entity: 'StockMovement',
      entityId: movement.id,
      newState: {
        type: dto.type,
        quantity: movementQty,
        previousBalance: currentQty,
        newBalance,
      },
    });

    return {
      movement,
      item: await this.prisma.inventoryItem.findUnique({ where: { id: itemId } }),
    };
  }

  async listStockMovements(itemId?: string) {
    return this.prisma.stockMovement.findMany({
      where: {
        ...(itemId ? { inventoryItemId: itemId } : {}),
      },
      include: {
        inventoryItem: { select: { id: true, name: true, sku: true, unit: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  // ==========================================
  // PRICING RULES / QUANTITY TIER OFFERS
  // ==========================================

  async listPricingRules(productId: string) {
    await this.getProductById(productId);
    return this.prisma.pricingMatrix.findMany({
      where: { productId },
      orderBy: { minQty: 'asc' },
    });
  }

  async addPricingRule(productId: string, dto: CreatePricingRuleDto, actorId?: string) {
    const product = await this.getProductById(productId);
    const base = Number(product.basePrice);

    let unitPrice = dto.unitPrice;
    if (dto.discountPercent !== undefined && (!unitPrice || unitPrice <= 0)) {
      unitPrice = Math.round(base * (1 - dto.discountPercent / 100) * 10000) / 10000;
    }
    if (!unitPrice || unitPrice <= 0) {
      unitPrice = base;
    }

    const combo = {
      ...(dto.attributeCombination || {}),
      discountPercent: dto.discountPercent,
      label: dto.label || (dto.discountPercent ? `${dto.discountPercent}% Volume Offer` : undefined),
    };

    const rule = await this.prisma.pricingMatrix.create({
      data: {
        productId,
        minQty: dto.minQty,
        maxQty: dto.maxQty,
        unitPrice: new Prisma.Decimal(unitPrice),
        attributeCombination: combo,
      },
    });

    await this.auditService.log({
      actorId,
      action: 'PRICING_RULE_CREATED',
      entity: 'PricingMatrix',
      entityId: rule.id,
      newState: rule,
    });

    return rule;
  }

  async updatePricingRule(ruleId: string, dto: UpdatePricingRuleDto, actorId?: string) {
    const current = await this.prisma.pricingMatrix.findUnique({ where: { id: ruleId } });
    if (!current) {
      throw new NotFoundException(`Pricing rule with ID '${ruleId}' not found`);
    }

    const product = await this.getProductById(current.productId);
    const base = Number(product.basePrice);

    let unitPrice = dto.unitPrice !== undefined ? dto.unitPrice : Number(current.unitPrice);
    if (dto.discountPercent !== undefined && (!dto.unitPrice || dto.unitPrice <= 0)) {
      unitPrice = Math.round(base * (1 - dto.discountPercent / 100) * 10000) / 10000;
    }

    const currentCombo = (current.attributeCombination as any) || {};
    const combo = {
      ...currentCombo,
      ...(dto.attributeCombination || {}),
      ...(dto.discountPercent !== undefined ? { discountPercent: dto.discountPercent } : {}),
      ...(dto.label !== undefined ? { label: dto.label } : {}),
    };

    const updated = await this.prisma.pricingMatrix.update({
      where: { id: ruleId },
      data: {
        ...(dto.minQty !== undefined ? { minQty: dto.minQty } : {}),
        ...(dto.maxQty !== undefined ? { maxQty: dto.maxQty } : {}),
        unitPrice: new Prisma.Decimal(unitPrice),
        attributeCombination: combo,
      },
    });

    await this.auditService.log({
      actorId,
      action: 'PRICING_RULE_UPDATED',
      entity: 'PricingMatrix',
      entityId: ruleId,
      previousState: current,
      newState: updated,
    });

    return updated;
  }

  async deletePricingRule(ruleId: string, actorId?: string) {
    const current = await this.prisma.pricingMatrix.findUnique({ where: { id: ruleId } });
    if (!current) {
      throw new NotFoundException(`Pricing rule with ID '${ruleId}' not found`);
    }

    await this.prisma.pricingMatrix.delete({ where: { id: ruleId } });

    await this.auditService.log({
      actorId,
      action: 'PRICING_RULE_DELETED',
      entity: 'PricingMatrix',
      entityId: ruleId,
      previousState: current,
    });

    return { success: true, message: 'Pricing rule deleted successfully' };
  }

  async saveBatchPricingRules(productId: string, dto: BatchPricingRulesDto, actorId?: string) {
    const product = await this.getProductById(productId);
    const base = Number(product.basePrice);

    return this.prisma.$transaction(async (tx) => {
      await tx.pricingMatrix.deleteMany({ where: { productId } });

      if (dto.rules && dto.rules.length > 0) {
        for (const r of dto.rules) {
          let unitPrice = r.unitPrice;
          if (r.discountPercent !== undefined && (!unitPrice || unitPrice <= 0)) {
            unitPrice = Math.round(base * (1 - r.discountPercent / 100) * 10000) / 10000;
          }
          if (!unitPrice || unitPrice <= 0) {
            unitPrice = base;
          }

          const combo = {
            ...(r.attributeCombination || {}),
            discountPercent: r.discountPercent,
            label: r.label || (r.discountPercent ? `${r.discountPercent}% Volume Offer` : undefined),
          };

          await tx.pricingMatrix.create({
            data: {
              productId,
              minQty: r.minQty,
              maxQty: r.maxQty,
              unitPrice: new Prisma.Decimal(unitPrice),
              attributeCombination: combo,
            },
          });
        }
      }

      return tx.pricingMatrix.findMany({
        where: { productId },
        orderBy: { minQty: 'asc' },
      });
    });
  }

  // ==========================================
  // NATIVE COMBINATION PRICING MATRIX
  // ==========================================

  async getPricingMatrix(productId: string) {
    await this.getProductById(productId);
    return this.prisma.pricingMatrix.findMany({
      where: { productId },
      orderBy: [{ minQty: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async savePricingMatrix(productId: string, dto: { rows: any[] }, actorId?: string) {
    await this.getProductById(productId);
    const rows = dto.rows || [];

    // Range & uniqueness validation
    const seenTiers = new Set<string>();
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const minQty = Number(r.minQty) || 1;
      const maxQty = Number(r.maxQty) || minQty;
      const isExcluded = Boolean(r.isExcluded || r.attributeCombination?.isExcluded || r.attributeCombination?.status === 'EXCLUDED');

      if (minQty < 1) {
        throw new BadRequestException(`Row ${i + 1}: Minimum quantity must be at least 1.`);
      }
      if (maxQty < minQty) {
        throw new BadRequestException(
          `Row ${i + 1}: Maximum quantity (${maxQty}) cannot be less than minimum quantity (${minQty}).`,
        );
      }
      if (!isExcluded && (r.unitPrice === undefined || Number(r.unitPrice) <= 0)) {
        throw new BadRequestException(`Row ${i + 1}: Active combinations must have a positive unit price.`);
      }

      const combo = r.attributeCombination || {};
      const normalizedCombo = Object.keys(combo)
        .filter((k) => !['isExcluded', 'label', 'status', 'discountPercent', 'exclusionReason', 'price', 'totalPrice', 'quantity'].includes(k))
        .sort()
        .reduce((acc: any, k) => {
          acc[k] = combo[k];
          return acc;
        }, {});
      const tierKey = `${JSON.stringify(normalizedCombo)}_${minQty}_${maxQty}`;
      if (seenTiers.has(tierKey)) {
        const qtyLabel = minQty === maxQty ? `Qty ${minQty}` : `bracket [${minQty}–${maxQty}]`;
        throw new BadRequestException(
          `Row ${i + 1}: Duplicate combination detected for ${qtyLabel}.`,
        );
      }
      seenTiers.add(tierKey);
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.pricingMatrix.deleteMany({ where: { productId } });

      for (const r of rows) {
        const isExcluded = Boolean(r.isExcluded || r.attributeCombination?.isExcluded || r.attributeCombination?.status === 'EXCLUDED');
        const rawPrice = r.attributeCombination?.price ?? r.attributeCombination?.totalPrice;
        const calcPrice = rawPrice !== undefined && rawPrice !== null ? Number(rawPrice) : Math.round(Number(r.unitPrice) * (Number(r.minQty) || 1) * 100) / 100;
        const qty = Number(r.minQty) || 1;
        const unitRate = Number(r.unitPrice) > 0 ? Number(r.unitPrice) : (calcPrice / Math.max(1, qty));

        const combo = {
          ...(r.attributeCombination || {}),
          price: calcPrice,
          totalPrice: calcPrice,
          quantity: qty,
          isExcluded,
          status: isExcluded ? 'EXCLUDED' : 'ACTIVE',
          ...(r.label ? { label: r.label } : {}),
          ...(r.discountPercent ? { discountPercent: Number(r.discountPercent) } : {}),
          ...(r.exclusionReason ? { exclusionReason: r.exclusionReason } : {}),
        };

        await tx.pricingMatrix.create({
          data: {
            productId,
            minQty: qty,
            maxQty: Number(r.maxQty) || qty,
            unitPrice: new Prisma.Decimal(unitRate),
            attributeCombination: combo,
          },
        });
      }

      await this.auditService.log({
        actorId,
        action: 'PRICING_MATRIX_SAVED',
        entity: 'Product',
        entityId: productId,
        reason: `Saved ${rows.length} manual combination matrix rows`,
      });

      return tx.pricingMatrix.findMany({
        where: { productId },
        orderBy: [{ minQty: 'asc' }, { createdAt: 'asc' }],
      });
    });
  }

  async generateMatrixCombinations(productId: string) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      include: {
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
        },
      },
    });

    if (!product) {
      throw new NotFoundException(`Product with ID '${productId}' not found`);
    }

    const groups = product.optionGroups.filter((g) => g.options.length > 0);
    if (groups.length === 0) {
      return { combinations: [] };
    }

    // Cartesian product across groups
    let combos: Array<Record<string, string>> = [{}];
    for (const group of groups) {
      const nextCombos: Array<Record<string, string>> = [];
      for (const existing of combos) {
        for (const opt of group.options) {
          nextCombos.push({
            ...existing,
            [group.code]: opt.value,
          });
        }
      }
      combos = nextCombos;
    }

    // Evaluate configuration rules on each combination
    const rules = product.configurationRules;
    const evaluated = combos.map((combo) => {
      let isExcluded = false;
      let exclusionReason: string | undefined = undefined;

      for (const rule of rules) {
        const condVal = combo[rule.conditionGroupCode];
        if (!condVal) continue;

        let conditionMet = false;
        if (rule.conditionOperator === 'EQUALS') {
          conditionMet = String(condVal) === String(rule.conditionOptionValue);
        } else if (rule.conditionOperator === 'NOT_EQUALS') {
          conditionMet = String(condVal) !== String(rule.conditionOptionValue);
        } else if (rule.conditionOperator === 'IN') {
          const arr = Array.isArray(rule.conditionOptionValue)
            ? rule.conditionOptionValue
            : String(rule.conditionOptionValue).split(',').map((s) => s.trim());
          conditionMet = arr.includes(String(condVal));
        }

        if (conditionMet) {
          if (rule.targetGroupCode && rule.targetOptionValue) {
            if (
              (rule.actionType === 'HIDE' || rule.actionType === 'DISABLE' || rule.actionType === 'HIDE_OPTION') &&
              combo[rule.targetGroupCode] === rule.targetOptionValue
            ) {
              isExcluded = true;
              exclusionReason = `Incompatible with rule "${rule.name}" (${rule.targetOptionValue} disabled when ${rule.conditionGroupCode}=${condVal})`;
              break;
            }
          }
        }
      }

      return {
        attributeCombination: combo,
        isExcluded,
        exclusionReason,
        unitPrice: Number(product.basePrice) || 0,
        minQty: product.minQuantity || 100,
        maxQty: product.minQuantity || 100,
      };
    });

    return {
      totalGenerated: evaluated.length,
      combinations: evaluated,
    };
  }

  // ==========================================
  // DYNAMIC GROUP-BASED ADDITIONAL PRICING
  // ==========================================

  async getAdditionalPricing(productId: string) {
    await this.getProductById(productId);
    return this.prisma.productAdditionalPricing.findMany({
      where: { productId },
      orderBy: [{ minQty: 'asc' }, { groupCode: 'asc' }, { optionValue: 'asc' }],
    });
  }

  async saveAdditionalPricing(productId: string, dto: SaveProductAdditionalPricingDto, actorId?: string) {
    const product = await this.getProductById(productId);
    const tiers = dto.tiers || [];

    // 1. Validation: Product Option Groups and active options check
    const productGroups = product.optionGroups || [];
    const groupMap = new Map<string, { group: any; optionValueSet: Set<string> }>();
    for (const g of productGroups) {
      const activeOptions = g.options.filter((o) => o.isActive !== false);
      groupMap.set(g.code, {
        group: g,
        optionValueSet: new Set(activeOptions.map((o) => o.value)),
      });
    }

    const seenCombos = new Set<string>();
    for (let i = 0; i < tiers.length; i++) {
      const t = tiers[i];
      const minQty = Number(t.minQty) || 1;
      const maxQty = Number(t.maxQty) || minQty;
      const unitPrice = Number(t.unitPrice) || 0;

      if (minQty < 1) {
        throw new BadRequestException(`Tier ${i + 1}: Minimum quantity must be at least 1.`);
      }
      if (maxQty < minQty) {
        throw new BadRequestException(
          `Tier ${i + 1}: Maximum quantity (${maxQty}) cannot be less than minimum quantity (${minQty}).`,
        );
      }
      if (unitPrice < 0) {
        throw new BadRequestException(`Tier ${i + 1}: Additional unit price cannot be negative.`);
      }

      // Check group exists on product
      const grpInfo = groupMap.get(t.groupCode);
      if (!grpInfo) {
        throw new BadRequestException(
          `Tier ${i + 1}: Option group code '${t.groupCode}' does not exist on product '${product.name}'.`,
        );
      }

      // Check option value exists in group
      if (!grpInfo.optionValueSet.has(t.optionValue)) {
        throw new BadRequestException(
          `Tier ${i + 1}: Option value '${t.optionValue}' does not belong to active options of group '${t.groupCode}'.`,
        );
      }

      // Check uniqueness of [groupCode, optionValue, minQty, maxQty]
      const tierKey = `${t.groupCode}_${t.optionValue}_${minQty}_${maxQty}`;
      if (seenCombos.has(tierKey)) {
        throw new BadRequestException(
          `Tier ${i + 1}: Duplicate additional pricing tier for '${t.groupCode}' / '${t.optionValue}' at quantity bracket [${minQty}–${maxQty}].`,
        );
      }
      seenCombos.add(tierKey);
    }

    // 2. Atomic persistence
    return this.prisma.$transaction(async (tx) => {
      await tx.productAdditionalPricing.deleteMany({ where: { productId } });

      for (const t of tiers) {
        const minQty = Number(t.minQty) || 1;
        const maxQty = Number(t.maxQty) || minQty;
        const unitPrice = Number(t.unitPrice) || 0;

        await tx.productAdditionalPricing.create({
          data: {
            productId,
            groupCode: t.groupCode,
            optionValue: t.optionValue,
            minQty,
            maxQty,
            unitPrice: new Prisma.Decimal(unitPrice),
            chargeBasis: t.chargeBasis || 'PER_UNIT',
            isExcluded: Boolean(t.isExcluded),
          },
        });
      }

      await this.auditService.log({
        actorId,
        action: 'PRODUCT_ADDITIONAL_PRICING_SAVED',
        entity: 'Product',
        entityId: productId,
        reason: `Saved ${tiers.length} group-based additional pricing tiers`,
      });

      return tx.productAdditionalPricing.findMany({
        where: { productId },
        orderBy: [{ minQty: 'asc' }, { groupCode: 'asc' }, { optionValue: 'asc' }],
      });
    });
  }

  async listMedia() {
    const itemsMap = new Map<string, { url: string; name: string; source: string }>();
    const isImageUrl = (url?: string | null) =>
      Boolean(url && !url.toLowerCase().endsWith('.pdf'));

    const [productImages, optionImages, reusableGroups] = await Promise.all([
      this.prisma.productImage.findMany({
        select: { url: true, altText: true },
        orderBy: { createdAt: 'desc' },
        take: 150,
      }),
      this.prisma.productOption.findMany({
        where: { imageUrl: { not: null } },
        select: { imageUrl: true, label: true },
        orderBy: { updatedAt: 'desc' },
        take: 150,
      }),
      this.prisma.reusableOptionGroup.findMany({
        select: { defaultOptions: true, name: true },
      }),
    ]);

    for (const img of productImages) {
      if (isImageUrl(img.url) && !itemsMap.has(img.url)) {
        const fallbackName = img.url.split('/').pop() || 'Product Image';
        itemsMap.set(img.url, {
          url: img.url,
          name: img.altText || fallbackName,
          source: 'product',
        });
      }
    }

    for (const opt of optionImages) {
      if (opt.imageUrl && isImageUrl(opt.imageUrl) && !itemsMap.has(opt.imageUrl)) {
        itemsMap.set(opt.imageUrl, {
          url: opt.imageUrl,
          name: opt.label || opt.imageUrl.split('/').pop() || 'Option Image',
          source: 'option',
        });
      }
    }

    for (const grp of reusableGroups) {
      if (Array.isArray(grp.defaultOptions)) {
        for (const raw of grp.defaultOptions as any[]) {
          if (raw?.imageUrl && isImageUrl(raw.imageUrl) && !itemsMap.has(raw.imageUrl)) {
            itemsMap.set(raw.imageUrl, {
              url: raw.imageUrl,
              name: raw.label || raw.imageUrl.split('/').pop() || grp.name,
              source: 'library',
            });
          }
        }
      }
    }

    const uploadsDir = path.join(process.cwd(), 'uploads', 'products');
    if (fs.existsSync(uploadsDir)) {
      try {
        const files = fs.readdirSync(uploadsDir);
        const imageExts = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.avif']);
        for (const file of files) {
          const ext = path.extname(file).toLowerCase();
          if (!imageExts.has(ext)) continue;
          const url = `/uploads/products/${file}`;
          if (!itemsMap.has(url)) {
            itemsMap.set(url, {
              url,
              name: file,
              source: 'uploads',
            });
          }
        }
      } catch {
        // Ignore filesystem read errors when listing local uploads
      }
    }

    return Array.from(itemsMap.values());
  }
}

