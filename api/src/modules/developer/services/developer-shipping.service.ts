import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ShippingCalculatorService } from '../../shipping/shipping-calculator.service';
import {
  DeveloperServiceabilityRequestDto,
  DeveloperShippingEstimateRequestDto,
} from '../dto/developer-api.dto';

@Injectable()
export class DeveloperShippingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly shippingCalculatorService: ShippingCalculatorService,
  ) {}

  async checkServiceability(dto: DeveloperServiceabilityRequestDto) {
    const cleanPin = dto.pincode.trim();
    const [result, exactRecord] = await Promise.all([
      this.shippingCalculatorService.checkServiceability(cleanPin),
      this.prisma.shippingPincode.findUnique({
        where: { pincode: cleanPin },
        select: { id: true, deliveryRestrictions: true },
      }),
    ]);

    const serviceabilitySource = exactRecord ? 'CONFIRMED_PINCODE_DATABASE' : 'NATIONAL_DEFAULT_ESTIMATE';

    return {
      pincode: result.pincode,
      isServiceable: result.isServiceable,
      serviceabilityConfidence: exactRecord ? 'CONFIRMED' : 'DEFAULT_NATIONAL_ESTIMATE',
      serviceabilitySource,
      location: {
        city: result.city || null,
        state: result.state || null,
      },
      zone: result.zone
        ? {
            code: result.zone.zoneCode,
            name: result.zone.zoneName,
          }
        : null,
      estimatedTransitDays: result.estimatedDays || null,
      additionalSurcharge: Number(result.additionalSurcharge || 0),
      currency: 'INR',
      limitations: exactRecord?.deliveryRestrictions
        ? [exactRecord.deliveryRestrictions]
        : !exactRecord
          ? ['Pincode not explicitly listed in local courier table; transit time is a national default estimate and not guaranteed courier service.']
          : [],
      message: result.message,
    };
  }

  async estimateShipping(dto: DeveloperShippingEstimateRequestDto) {
    let productionDays: number | null = null;
    if (dto.productId) {
      const prod = await this.prisma.product.findFirst({
        where: {
          isActive: true,
          status: 'PUBLISHED',
          OR: [{ id: dto.productId }, { slug: dto.productId }, { sku: dto.productId }],
        },
        select: { id: true, productionDays: true },
      });
      if (!prod) {
        throw new NotFoundException(`Published product '${dto.productId}' not found.`);
      }
      productionDays = prod.productionDays;
    }

    const breakdown = await this.shippingCalculatorService.calculateShipping({
      productId: dto.productId,
      quantity: dto.quantity,
      destinationPincode: dto.destinationPincode,
      orderSubtotal: dto.orderSubtotal,
      deliveryMethod: dto.deliveryMethod || 'COURIER',
      items: dto.items,
    });

    const exactPinRecord =
      dto.destinationPincode && dto.deliveryMethod !== 'STORE_PICKUP'
        ? await this.prisma.shippingPincode.findUnique({
            where: { pincode: dto.destinationPincode.trim() },
            select: { id: true, deliveryRestrictions: true },
          })
        : null;

    const isConfirmedServiceability =
      dto.deliveryMethod === 'STORE_PICKUP' ? true : Boolean(exactPinRecord);

    return {
      status: breakdown.status,
      currency: 'INR',
      deliveryMethod: breakdown.deliveryMethod,
      destinationPincode: breakdown.destinationPincode || null,
      isServiceable: breakdown.isServiceable,
      serviceabilityConfidence:
        dto.deliveryMethod === 'STORE_PICKUP'
          ? 'STORE_PICKUP'
          : !dto.destinationPincode
            ? 'PENDING_PINCODE'
            : isConfirmedServiceability
              ? 'CONFIRMED'
              : 'DEFAULT_NATIONAL_ESTIMATE',
      location: breakdown.pincodeLocation
        ? {
            city: breakdown.pincodeLocation.city,
            district: breakdown.pincodeLocation.district || null,
            state: breakdown.pincodeLocation.state,
          }
        : null,
      zone: breakdown.zone
        ? {
            code: breakdown.zone.code,
            name: breakdown.zone.name,
          }
        : null,
      charges: {
        baseShippingCharge: breakdown.baseShippingCharge,
        additionalWeightCharge: breakdown.additionalWeightCharge,
        zoneSurcharge: breakdown.zoneSurcharge,
        pincodeSurcharge: breakdown.pincodeSurcharge,
        packagingCharge: breakdown.packagingCharge,
        isFreeShippingApplied: breakdown.isFreeShippingApplied,
        freeShippingThreshold: breakdown.freeShippingThreshold,
        finalShippingAmount: breakdown.finalShippingAmount,
      },
      weightSummary: {
        productWeightGrams: breakdown.productWeightGrams,
        packagingWeightGrams: breakdown.packaging.weightGrams,
        actualWeightGrams: breakdown.actualWeightGrams,
        volumetricWeightGrams: breakdown.volumetricWeightGrams,
        billableWeightGrams: breakdown.billableWeightGrams,
      },
      timing: {
        productionDays,
        estimatedTransitDays:
          dto.deliveryMethod === 'STORE_PICKUP'
            ? '0 business days (Plant pickup once ready)'
            : breakdown.pincodeLocation?.estimatedDays || breakdown.zone?.estimatedDeliveryDays || null,
        note: 'Production time and courier transit time are separate.',
      },
      limitations: exactPinRecord?.deliveryRestrictions
        ? [exactPinRecord.deliveryRestrictions]
        : dto.deliveryMethod !== 'STORE_PICKUP' && dto.destinationPincode && !exactPinRecord
          ? ['Default national-zone estimate used; courier serviceability for this pincode is not explicitly confirmed.']
          : [],
      message: breakdown.serviceabilityMessage || breakdown.calculationBasis,
    };
  }
}
