import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PricingService } from '../../pricing/pricing.service';
import { ShippingConfigService } from '../../shipping/shipping-config.service';
import { DeveloperQuoteRequestDto } from '../dto/developer-api.dto';

@Injectable()
export class DeveloperPricingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricingService: PricingService,
    private readonly shippingConfigService: ShippingConfigService,
  ) {}

  async calculateQuote(dto: DeveloperQuoteRequestDto) {
    // 1. Authoritative published product lookup (strict 404, no silent fallback)
    const product = await this.prisma.product.findFirst({
      where: {
        isActive: true,
        status: 'PUBLISHED',
        OR: [{ id: dto.productId }, { slug: dto.productId }, { sku: dto.productId }],
      },
      select: {
        id: true,
        sku: true,
        slug: true,
        name: true,
        minQuantity: true,
        maxQuantity: true,
        quantityStep: true,
        productionDays: true,
        allowMultipleVariants: true,
      },
    });

    if (!product) {
      throw new NotFoundException({
        code: 'PRODUCT_NOT_FOUND',
        message: `Published product '${dto.productId}' not found.`,
      });
    }

    if (dto.variantLines && dto.variantLines.length > 0 && !product.allowMultipleVariants) {
      // Still allow PricingService to validate if configured, or note clearly
    }

    // 2. Derive interstate tax treatment authoritatively from origin state vs destination pincode state
    let derivedInterState = dto.isInterState;
    let taxDerivationSource: 'PINCODE_STATE_MATCH' | 'EXPLICIT_REQUEST' | 'DEFAULT_INTRASTATE' =
      dto.isInterState !== undefined ? 'EXPLICIT_REQUEST' : 'DEFAULT_INTRASTATE';

    const deliveryMethod = dto.deliveryMethod || 'COURIER';
    if (deliveryMethod === 'STORE_PICKUP') {
      derivedInterState = false;
      taxDerivationSource = 'PINCODE_STATE_MATCH';
    } else if (dto.shippingPincode && derivedInterState === undefined) {
      const [shipConfig, pinRecord] = await Promise.all([
        this.shippingConfigService.getConfiguration().catch(() => null),
        this.prisma.shippingPincode
          .findUnique({ where: { pincode: dto.shippingPincode }, select: { state: true } })
          .catch(() => null),
      ]);
      if (shipConfig?.originState && pinRecord?.state) {
        derivedInterState =
          shipConfig.originState.trim().toLowerCase() !== pinRecord.state.trim().toLowerCase();
        taxDerivationSource = 'PINCODE_STATE_MATCH';
      }
    }

    // 3. Delegate authoritative calculation to existing PricingService (single source of truth)
    const rawQuote = await this.pricingService.calculateQuote({
      productId: product.id,
      quantity: dto.quantity,
      fieldValues: dto.fieldValues,
      variantLines: dto.variantLines,
      hasArtwork: dto.hasArtwork,
      hasDesignService: dto.hasDesignService,
      hasReferenceImage: dto.hasReferenceImage,
      shippingPincode: deliveryMethod === 'STORE_PICKUP' ? undefined : dto.shippingPincode,
      deliveryMethod,
      isInterState: Boolean(derivedInterState),
    });

    // 4. Distinguish complete quotes vs incomplete estimates (never treat missing pincode as confirmed free shipping)
    const missingForCompleteQuote: string[] = [];
    if (deliveryMethod === 'COURIER' && !dto.shippingPincode) {
      missingForCompleteQuote.push('shippingPincode');
    }
    const isCompleteQuote = missingForCompleteQuote.length === 0;
    const shippingStatus =
      deliveryMethod === 'STORE_PICKUP'
        ? 'STORE_PICKUP'
        : !dto.shippingPincode
          ? 'PENDING_PINCODE'
          : rawQuote.shipping?.status || (rawQuote.isFreeShippingApplied ? 'FREE' : 'CALCULATED');

    const taxType = derivedInterState ? 'IGST' : 'CGST_SGST';

    return {
      calculatedAt: new Date().toISOString(),
      currency: 'INR',
      quoteCompleteness: isCompleteQuote ? 'COMPLETE' : 'INCOMPLETE_ESTIMATE',
      isCompleteQuote,
      missingFieldsForCompleteQuote: missingForCompleteQuote,
      product: {
        id: product.id,
        sku: product.sku,
        slug: product.slug,
        name: product.name,
      },
      quantity: rawQuote.quantity,
      isMultiVariant: Boolean(rawQuote.isMultiVariant),
      variantLines: rawQuote.variantLines || undefined,
      normalizedSelections: rawQuote.selectedOptionsSummary.map((opt) => ({
        groupCode: opt.optionCode,
        groupName: opt.optionName,
        valueCode: opt.valueCode,
        valueLabel: opt.valueName,
        priceModifier: opt.priceModifier,
        matchedTier: opt.matchedTier || null,
      })),
      pricing: {
        unitPrice: rawQuote.unitPrice,
        baseSubtotal: rawQuote.baseSubtotal,
        optionsCost: rawQuote.optionsCost,
        discountAmount: rawQuote.discountAmount,
        discountPercent: rawQuote.discountPercent,
        appliedOffer: rawQuote.appliedOffer || null,
        artworkFee: rawQuote.artworkFee,
        designServiceFee: rawQuote.designServiceFee,
        additionalChargesTotal: rawQuote.additionalChargesTotal || 0,
        appliedCharges: rawQuote.appliedCharges || [],
        subtotal: rawQuote.subtotal,
      },
      shipping: {
        status: shippingStatus,
        deliveryMethod,
        destinationPincode: dto.shippingPincode || null,
        estimatedShipping: deliveryMethod === 'COURIER' && !dto.shippingPincode ? null : rawQuote.estimatedShipping,
        isFreeShippingApplied:
          deliveryMethod === 'COURIER' && !dto.shippingPincode ? false : Boolean(rawQuote.isFreeShippingApplied),
        freeShippingThreshold: rawQuote.freeShippingThreshold,
        zoneName: rawQuote.shipping?.zone?.name || rawQuote.matchedZone?.zoneName || null,
        estimatedTransitDays:
          rawQuote.shipping?.pincodeLocation?.estimatedDays ||
          rawQuote.shipping?.zone?.estimatedDeliveryDays ||
          null,
      },
      tax: {
        gstRatePercent: rawQuote.gstRatePercent ?? 18,
        taxType,
        derivationSource: taxDerivationSource,
        cgst: derivedInterState ? 0 : rawQuote.cgst,
        sgst: derivedInterState ? 0 : rawQuote.sgst,
        igst: derivedInterState ? rawQuote.totalTax : 0,
        totalTax: rawQuote.totalTax,
      },
      grandTotal: rawQuote.grandTotal,
      productionEstimate: {
        productionDays: rawQuote.productionDays,
        note: 'Production time excludes courier transit time.',
      },
    };
  }
}
