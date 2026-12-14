import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PricingService } from '../../pricing/pricing.service';
import { DeveloperOrdersService } from './developer-orders.service';
import { DeveloperArtworkService } from './developer-artwork.service';
import { AuthenticatedDeveloperContext } from '../security/developer-decorators';
import { DeveloperAddCartItemDto, DeveloperUpdateCartItemDto } from '../dto/developer-v11.dto';

@Injectable()
export class DeveloperCartService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricingService: PricingService,
    private readonly developerOrdersService: DeveloperOrdersService,
    private readonly developerArtworkService: DeveloperArtworkService,
  ) {}

  private async getOrCreateActiveCart(applicationId: string, customerId: string) {
    let cart = await this.prisma.developerCart.findFirst({
      where: { applicationId, customerId, status: 'ACTIVE' },
      include: { items: { orderBy: { createdAt: 'asc' } } },
    });

    if (!cart) {
      cart = await this.prisma.developerCart.create({
        data: { applicationId, customerId, status: 'ACTIVE', currency: 'INR' },
        include: { items: { orderBy: { createdAt: 'asc' } } },
      });
    }
    return cart;
  }

  async evaluateCartWithTotals(cart: any) {
    const evaluatedItems: any[] = [];
    const validationErrors: Array<{ itemId: string; error: string }> = [];
    let subtotal = 0;
    let maxProductionDays = 0;

    for (const item of cart.items || []) {
      try {
        const hasArtwork =
          Boolean(item.artworkUploadIds && Object.keys(item.artworkUploadIds as any).length > 0);
        const hasRef = Array.isArray(item.referenceUploadIds) && item.referenceUploadIds.length > 0;
        const quote = await this.pricingService.calculateQuote({
          productId: item.productId,
          quantity: item.quantity,
          fieldValues: (item.fieldValues as Record<string, any>) || undefined,
          variantLines: (item.variantLines as any[]) || undefined,
          hasArtwork,
          hasDesignService: Boolean(item.hasDesignService),
          hasReferenceImage: hasRef,
          deliveryMethod: 'COURIER',
        });

        subtotal += quote.subtotal;
        if (quote.productionDays > maxProductionDays) {
          maxProductionDays = quote.productionDays;
        }

        evaluatedItems.push({
          itemId: item.id,
          productId: item.productId,
          quantity: quote.quantity,
          fieldValues: item.fieldValues || {},
          variantLines: item.variantLines || null,
          artworkUploadIds: item.artworkUploadIds || null,
          referenceUploadIds: item.referenceUploadIds || [],
          hasDesignService: Boolean(item.hasDesignService),
          designBrief: item.designBrief || null,
          jobName: item.jobName || null,
          pricing: {
            unitPrice: quote.unitPrice,
            subtotal: quote.subtotal,
            artworkFee: quote.artworkFee,
            designServiceFee: quote.designServiceFee,
            additionalChargesTotal: quote.additionalChargesTotal || 0,
            discountAmount: quote.discountAmount,
            productionDays: quote.productionDays,
          },
          isValid: true,
        });
      } catch (err: any) {
        validationErrors.push({ itemId: item.id, error: err?.message || 'Item configuration invalid' });
        evaluatedItems.push({
          itemId: item.id,
          productId: item.productId,
          quantity: item.quantity,
          isValid: false,
          error: err?.message || 'Item configuration invalid',
        });
      }
    }

    subtotal = Math.round(subtotal * 100) / 100;

    return {
      cartId: cart.id,
      status: cart.status,
      currency: cart.currency || 'INR',
      itemCount: evaluatedItems.length,
      items: evaluatedItems,
      totals: {
        itemsSubtotal: subtotal,
        estimatedTaxNote: 'Final shipping and GST are calculated in POST /api/v1/developer/orders/preview once delivery method and shipping address are selected.',
        estimatedProductionDays: maxProductionDays,
      },
      isValid: validationErrors.length === 0 && evaluatedItems.length > 0,
      validationErrors,
      updatedAt: cart.updatedAt ? new Date(cart.updatedAt).toISOString() : null,
    };
  }

  async getCart(customerToken: string | undefined, devCtx: AuthenticatedDeveloperContext) {
    const { customerId } = await this.developerOrdersService.resolveVerifiedCustomerSession(customerToken, devCtx);
    const cart = await this.getOrCreateActiveCart(devCtx.applicationId, customerId);
    return this.evaluateCartWithTotals(cart);
  }

  async addItem(
    customerToken: string | undefined,
    dto: DeveloperAddCartItemDto,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    const { customerId } = await this.developerOrdersService.resolveVerifiedCustomerSession(customerToken, devCtx);
    const product = await this.prisma.product.findFirst({
      where: {
        isActive: true,
        status: 'PUBLISHED',
        OR: [{ id: dto.productId }, { slug: dto.productId }, { sku: dto.productId }],
      },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException(`Published product '${dto.productId}' not found.`);
    }

    // Verify any attached uploads belong to customer and are VERIFIED (never QUARANTINED/REJECTED)
    if (dto.artworkUploadIds && Object.keys(dto.artworkUploadIds).length > 0) {
      await this.developerArtworkService.resolveVerifiedUploadsForCustomer(
        Object.values(dto.artworkUploadIds),
        devCtx.applicationId,
        customerId,
        'ARTWORK',
      );
    }
    if (dto.referenceUploadIds && dto.referenceUploadIds.length > 0) {
      await this.developerArtworkService.resolveVerifiedUploadsForCustomer(
        dto.referenceUploadIds,
        devCtx.applicationId,
        customerId,
        'REFERENCE',
      );
    }

    // Authoritative validation through PricingService before adding to cart
    await this.pricingService.calculateQuote({
      productId: product.id,
      quantity: dto.quantity,
      fieldValues: dto.fieldValues,
      variantLines: dto.variantLines,
      hasArtwork: Boolean(dto.artworkUploadIds && Object.keys(dto.artworkUploadIds).length > 0),
      hasDesignService: Boolean(dto.hasDesignService),
      hasReferenceImage: Boolean(dto.referenceUploadIds && dto.referenceUploadIds.length > 0),
      deliveryMethod: 'COURIER',
    });

    const cart = await this.getOrCreateActiveCart(devCtx.applicationId, customerId);
    await this.prisma.developerCartItem.create({
      data: {
        cartId: cart.id,
        productId: product.id,
        quantity: dto.quantity,
        fieldValues: (dto.fieldValues || {}) as any,
        variantLines: (dto.variantLines || undefined) as any,
        artworkUploadIds: (dto.artworkUploadIds || undefined) as any,
        referenceUploadIds: dto.referenceUploadIds || [],
        hasDesignService: Boolean(dto.hasDesignService),
        designBrief: dto.designBrief?.trim() || null,
        jobName: dto.jobName?.trim() || null,
      },
    });

    const refreshed = await this.getOrCreateActiveCart(devCtx.applicationId, customerId);
    return this.evaluateCartWithTotals(refreshed);
  }

  async updateItem(
    itemId: string,
    customerToken: string | undefined,
    dto: DeveloperUpdateCartItemDto,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    const { customerId } = await this.developerOrdersService.resolveVerifiedCustomerSession(customerToken, devCtx);
    const existing = await this.prisma.developerCartItem.findUnique({
      where: { id: itemId },
      include: { cart: true },
    });

    if (!existing) throw new NotFoundException(`Cart item '${itemId}' not found.`);
    if (existing.cart.applicationId !== devCtx.applicationId || existing.cart.customerId !== customerId) {
      throw new ForbiddenException('You are not authorized to modify this cart item.');
    }

    if (dto.artworkUploadIds && Object.keys(dto.artworkUploadIds).length > 0) {
      await this.developerArtworkService.resolveVerifiedUploadsForCustomer(
        Object.values(dto.artworkUploadIds),
        devCtx.applicationId,
        customerId,
        'ARTWORK',
      );
    }
    if (dto.referenceUploadIds && dto.referenceUploadIds.length > 0) {
      await this.developerArtworkService.resolveVerifiedUploadsForCustomer(
        dto.referenceUploadIds,
        devCtx.applicationId,
        customerId,
        'REFERENCE',
      );
    }

    const nextQty = dto.quantity ?? existing.quantity;
    const nextFieldValues = dto.fieldValues ?? ((existing.fieldValues as Record<string, any>) || undefined);
    const nextVariantLines = dto.variantLines ?? ((existing.variantLines as any[]) || undefined);
    const nextArt = dto.artworkUploadIds ?? ((existing.artworkUploadIds as Record<string, string>) || undefined);
    const nextRef = dto.referenceUploadIds ?? existing.referenceUploadIds;
    const nextDesign = dto.hasDesignService ?? existing.hasDesignService;

    await this.pricingService.calculateQuote({
      productId: existing.productId,
      quantity: nextQty,
      fieldValues: nextFieldValues,
      variantLines: nextVariantLines,
      hasArtwork: Boolean(nextArt && Object.keys(nextArt).length > 0),
      hasDesignService: Boolean(nextDesign),
      hasReferenceImage: nextRef.length > 0,
      deliveryMethod: 'COURIER',
    });

    await this.prisma.developerCartItem.update({
      where: { id: itemId },
      data: {
        quantity: nextQty,
        fieldValues: (nextFieldValues || {}) as any,
        variantLines: (nextVariantLines || undefined) as any,
        artworkUploadIds: (nextArt || undefined) as any,
        referenceUploadIds: nextRef,
        hasDesignService: Boolean(nextDesign),
        ...(dto.designBrief !== undefined ? { designBrief: dto.designBrief?.trim() || null } : {}),
        ...(dto.jobName !== undefined ? { jobName: dto.jobName?.trim() || null } : {}),
      },
    });

    const refreshed = await this.getOrCreateActiveCart(devCtx.applicationId, customerId);
    return this.evaluateCartWithTotals(refreshed);
  }

  async removeItem(
    itemId: string,
    customerToken: string | undefined,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    const { customerId } = await this.developerOrdersService.resolveVerifiedCustomerSession(customerToken, devCtx);
    const existing = await this.prisma.developerCartItem.findUnique({
      where: { id: itemId },
      include: { cart: true },
    });

    if (!existing) throw new NotFoundException(`Cart item '${itemId}' not found.`);
    if (existing.cart.applicationId !== devCtx.applicationId || existing.cart.customerId !== customerId) {
      throw new ForbiddenException('You are not authorized to remove this cart item.');
    }

    await this.prisma.developerCartItem.delete({ where: { id: itemId } });
    const refreshed = await this.getOrCreateActiveCart(devCtx.applicationId, customerId);
    return this.evaluateCartWithTotals(refreshed);
  }

  async validateCart(customerToken: string | undefined, devCtx: AuthenticatedDeveloperContext) {
    const evaluated = await this.getCart(customerToken, devCtx);
    if (!evaluated.isValid && evaluated.itemCount === 0) {
      throw new BadRequestException('Shopping cart is empty.');
    }
    return evaluated;
  }
}
