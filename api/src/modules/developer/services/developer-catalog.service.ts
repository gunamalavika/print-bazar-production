import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ProductsService } from '../../products/products.service';
import { evaluateProductConfiguration } from '../../products/rules/product-rules-engine';
import { DeveloperProductListQueryDto, DeveloperValidateOptionsDto } from '../dto/developer-api.dto';

@Injectable()
export class DeveloperCatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly productsService: ProductsService,
  ) {}

  async listCategories() {
    const categories = await this.productsService.listCategories();
    return {
      data: categories.map((cat: any) => ({
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        description: cat.description || null,
        imageUrl: cat.image || null,
        parentId: cat.parentId || null,
        sortOrder: cat.sortOrder ?? 0,
        productCount: cat._count?.products ?? 0,
      })),
      total: categories.length,
    };
  }

  async listProducts(query: DeveloperProductListQueryDto) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    let resolvedCategoryId = query.categoryId;
    if (!resolvedCategoryId && query.categorySlug) {
      const cat = await this.prisma.productCategory.findFirst({
        where: { slug: query.categorySlug.trim().toLowerCase(), isActive: true },
        select: { id: true },
      });
      if (!cat) {
        return {
          data: [],
          meta: { page, limit, total: 0, totalPages: 0 },
        };
      }
      resolvedCategoryId = cat.id;
    }

    const where: any = {
      isActive: true,
      status: 'PUBLISHED',
      ...(resolvedCategoryId ? { categoryId: resolvedCategoryId } : {}),
      ...(query.featured === 'true' ? { isFeatured: true } : {}),
      ...(query.updatedSince ? { updatedAt: { gte: new Date(query.updatedSince) } } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search.trim(), mode: 'insensitive' } },
              { description: { contains: query.search.trim(), mode: 'insensitive' } },
              { sku: { contains: query.search.trim(), mode: 'insensitive' } },
              { tags: { has: query.search.trim() } },
            ],
          }
        : {}),
    };

    const [products, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ sortOrder: 'asc' }, { updatedAt: 'desc' }],
        select: {
          id: true,
          sku: true,
          slug: true,
          name: true,
          description: true,
          pricingModel: true,
          basePrice: true,
          minQuantity: true,
          maxQuantity: true,
          quantityStep: true,
          productionDays: true,
          defaultSize: true,
          isFeatured: true,
          tags: true,
          keyPoints: true,
          allowMultipleVariants: true,
          variantDimensions: true,
          artworkRequirement: true,
          designServiceRequirement: true,
          updatedAt: true,
          category: {
            select: { id: true, name: true, slug: true },
          },
          images: {
            where: { isPrimary: true },
            take: 1,
            select: { url: true, altText: true },
          },
        },
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      data: products.map((p) => ({
        id: p.id,
        sku: p.sku,
        slug: p.slug,
        name: p.name,
        description: p.description || null,
        category: p.category,
        primaryImageUrl: p.images?.[0]?.url || null,
        startingPrice: Number(p.basePrice || 0),
        currency: 'INR',
        pricingModel: p.pricingModel,
        allowedQuantities: {
          min: p.minQuantity,
          max: p.maxQuantity,
          step: p.quantityStep || null,
        },
        productionDays: p.productionDays,
        defaultSize: p.defaultSize || null,
        isFeatured: p.isFeatured,
        tags: p.tags || [],
        keyPoints: p.keyPoints || [],
        allowMultipleVariants: p.allowMultipleVariants,
        variantDimensions: p.variantDimensions || [],
        artworkRequirement: p.artworkRequirement,
        designServiceRequirement: p.designServiceRequirement,
        updatedAt: p.updatedAt.toISOString(),
      })),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getProductDetail(idOrSlug: string) {
    if (!idOrSlug || !idOrSlug.trim()) {
      throw new BadRequestException('Product identifier is required.');
    }

    const product = await this.productsService.getProductBySlug(idOrSlug.trim());
    if (!product || product.status !== 'PUBLISHED' || !product.isActive) {
      throw new NotFoundException(`Published product '${idOrSlug}' not found.`);
    }

    const visibleGroups = (product.optionGroups || [])
      .filter((g: any) => g.isActive !== false && g.isCustomerVisible !== false)
      .map((g: any) => ({
        id: g.id,
        code: g.code,
        name: g.name,
        description: g.description || null,
        inputType: g.inputType,
        isRequired: Boolean(g.isRequired),
        selectionBehavior: g.selectionBehavior || 'SINGLE',
        options: (g.options || [])
          .filter((o: any) => o.isActive !== false)
          .map((o: any) => ({
            id: o.id,
            label: o.label,
            value: o.value,
            isDefault: Boolean(o.isDefault),
            fileCount: o.fileCount ?? 0,
            fileSlotLabels: o.fileSlotLabels || [],
            minMegapixels: o.minMegapixels ?? null,
          })),
      }));

    // Extract distinct allowed quantity tiers from pricing matrices (if discrete)
    const matrixQuantities = Array.from(
      new Set(
        (product.pricingMatrices || [])
          .filter((m: any) => {
            const c = (m.attributeCombination as any) || {};
            return !c.isExcluded && c.status !== 'EXCLUDED';
          })
          .map((m: any) => Number(m.minQty))
          .filter((q: number) => Number.isFinite(q) && q > 0),
      ),
    ).sort((a, b) => a - b);

    const customerRules = (product.configurationRules || [])
      .filter((r: any) => r.isActive !== false)
      .map((r: any) => ({
        id: r.id,
        name: r.name,
        conditionGroupCode: r.conditionGroupCode,
        conditionOperator: r.conditionOperator,
        conditionOptionValue: r.conditionOptionValue,
        actionType: r.actionType,
        targetGroupCode: r.targetGroupCode || null,
        targetOptionValue: r.targetOptionValue || null,
      }));

    return {
      id: product.id,
      sku: product.sku,
      slug: product.slug,
      name: product.name,
      description: product.description || null,
      category: product.category
        ? {
            id: product.category.id,
            name: product.category.name,
            slug: product.category.slug,
            parent: product.category.parent || null,
          }
        : null,
      images: (product.images || []).map((img: any) => ({
        url: img.url,
        altText: img.altText || null,
        isPrimary: Boolean(img.isPrimary),
      })),
      startingPrice: Number(product.basePrice || 0),
      currency: 'INR',
      pricingModel: product.pricingModel,
      allowedQuantities: {
        min: product.minQuantity,
        max: product.maxQuantity,
        step: product.quantityStep || null,
        tiers: matrixQuantities,
      },
      productionDays: product.productionDays,
      defaultSize: product.defaultSize || null,
      keyPoints: product.keyPoints || [],
      tags: product.tags || [],
      allowMultipleVariants: Boolean(product.allowMultipleVariants),
      variantDimensions: product.variantDimensions || [],
      optionGroups: visibleGroups,
      configurationRules: customerRules,
      artworkRequirements: {
        requirement: product.artworkRequirement,
        artworkFee: Number(product.artworkPrice || 0),
        qualityVerification: Boolean(product.artworkQualityVerification),
        minimumMegapixels: product.minimumArtworkMegapixels ?? 1.0,
        acceptedFileFormats: product.artworkFileFormats || ['PDF', 'AI', 'PSD', 'TIFF', 'JPG'],
        maxFileSizeMb: product.maxArtworkFileSizeMb ?? 100,
        referenceImageRequirement: product.referenceImageRequirement,
      },
      designRequirements: {
        requirement: product.designServiceRequirement,
        designServiceFee: Number((product as any).designServiceFee ?? product.designServicePrice ?? 0),
        guidelines: product.designGuidelines || null,
        guidelinesPdfUrl: (product as any).designGuidelinesPdfUrl || null,
      },
      updatedAt: product.updatedAt ? new Date(product.updatedAt).toISOString() : null,
    };
  }

  async validateOptions(dto: DeveloperValidateOptionsDto) {
    const product = await this.prisma.product.findFirst({
      where: {
        isActive: true,
        status: 'PUBLISHED',
        OR: [{ id: dto.productId }, { slug: dto.productId }, { sku: dto.productId }],
      },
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
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!product) {
      throw new NotFoundException(`Published product '${dto.productId}' not found.`);
    }

    const evaluation = evaluateProductConfiguration(
      product.optionGroups.map((g) => ({
        id: g.id,
        name: g.name,
        code: g.code,
        isRequired: g.isRequired,
        isCustomerVisible: g.isCustomerVisible,
        options: g.options.map((o) => ({
          id: o.id,
          label: o.label,
          value: o.value,
          isActive: o.isActive,
          isDefault: o.isDefault,
          priceModifier: Number(o.priceModifier || 0),
          priceModifierType: o.priceModifierType,
        })),
      })),
      product.configurationRules as any,
      dto.fieldValues || {},
    );

    return {
      productId: product.id,
      productName: product.name,
      isValid: evaluation.isValid,
      errors: evaluation.errors,
      invalidCombinations: evaluation.invalidCombinations,
      visibleGroupCodes: evaluation.visibleGroupCodes,
      sanitizedSelections: evaluation.sanitizedSelections,
      changedSelections: evaluation.changedSelections,
      activeCharges: evaluation.activeCharges,
    };
  }
}
