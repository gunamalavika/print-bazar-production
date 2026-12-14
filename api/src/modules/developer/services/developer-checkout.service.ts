import {
  Injectable,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { PricingService } from '../../pricing/pricing.service';
import { ShippingCalculatorService } from '../../shipping/shipping-calculator.service';
import { ShippingGstService } from '../../shipping-gst/shipping-gst.service';
import { OrdersService } from '../../orders/orders.service';
import { AuditService } from '../../audit/audit.service';
import { DeveloperOrdersService } from './developer-orders.service';
import { DeveloperArtworkService } from './developer-artwork.service';
import { AuthenticatedDeveloperContext } from '../security/developer-decorators';
import {
  DeveloperOrderPreviewRequestDto,
  DeveloperCreateOrderRequestDto,
  DeveloperCancelOrderDto,
} from '../dto/developer-v11.dto';
import { UserRole } from '../../../common/types/roles';
import { DeliveryMethod, OrderChannel } from '@prisma/client';

@Injectable()
export class DeveloperCheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricingService: PricingService,
    private readonly shippingCalculatorService: ShippingCalculatorService,
    private readonly shippingGstService: ShippingGstService,
    private readonly ordersService: OrdersService,
    private readonly auditService: AuditService,
    private readonly developerOrdersService: DeveloperOrdersService,
    private readonly developerArtworkService: DeveloperArtworkService,
  ) {}

  private computeConfirmationHash(snapshot: any): string {
    const canonical = JSON.stringify({
      customerId: snapshot.customerId,
      deliveryMethod: snapshot.deliveryMethod,
      paymentMode: snapshot.paymentMode,
      shippingAddressId: snapshot.shippingAddressId || null,
      items: snapshot.items.map((it: any) => ({
        productId: it.productId,
        quantity: it.quantity,
        fieldValues: it.fieldValues || {},
        variantLines: it.variantLines || null,
        hasDesignService: Boolean(it.hasDesignService),
        subtotal: it.subtotal,
      })),
      subtotal: snapshot.totals.subtotal,
      shippingAmount: snapshot.totals.shippingAmount,
      taxAmount: snapshot.totals.taxAmount,
      grandTotal: snapshot.totals.grandTotal,
    });
    return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
  }

  private async buildAuthoritativeSnapshot(
    customerId: string,
    applicationId: string,
    rawItems: any[],
    shippingAddressId: string | undefined,
    billingAddressId: string | undefined,
    deliveryMethod: 'COURIER' | 'STORE_PICKUP',
    paymentMode: 'FULL' | 'SPLIT_50',
    customerNotes?: string,
  ) {
    if (!rawItems || rawItems.length === 0) {
      throw new BadRequestException('At least one item is required to preview or create an order.');
    }

    let shippingAddress: any = null;
    if (deliveryMethod === 'COURIER') {
      if (!shippingAddressId) {
        throw new BadRequestException('shippingAddressId is required for COURIER delivery.');
      }
      shippingAddress = await this.prisma.address.findUnique({ where: { id: shippingAddressId } });
      if (!shippingAddress) throw new NotFoundException(`Shipping address '${shippingAddressId}' not found.`);
      if (shippingAddress.customerId !== customerId) {
        throw new ForbiddenException('Shipping address does not belong to the verified customer.');
      }
    }

    let billingAddress: any = null;
    if (billingAddressId) {
      billingAddress = await this.prisma.address.findUnique({ where: { id: billingAddressId } });
      if (!billingAddress || billingAddress.customerId !== customerId) {
        throw new ForbiddenException('Billing address does not belong to the verified customer.');
      }
    }

    const evaluatedItems: any[] = [];
    const allUploadIds: string[] = [];
    let subtotal = 0;
    let maxProductionDays = 0;

    for (const raw of rawItems) {
      const product = await this.prisma.product.findFirst({
        where: {
          isActive: true,
          status: 'PUBLISHED',
          OR: [{ id: raw.productId }, { slug: raw.productId }, { sku: raw.productId }],
        },
        select: {
          id: true,
          sku: true,
          name: true,
          trackInventory: true,
          stockQuantity: true,
          artworkRequirement: true,
        },
      });
      if (!product) {
        throw new NotFoundException(`Published product '${raw.productId}' not found.`);
      }
      if (product.trackInventory && Number(product.stockQuantity) < Number(raw.quantity)) {
        throw new BadRequestException({
          code: 'INSUFFICIENT_INVENTORY',
          message: `Insufficient stock for '${product.name}'. Requested ${raw.quantity}, available ${product.stockQuantity}.`,
        });
      }

      // Verify any attached uploads are owned and VERIFIED
      const artworkMap = (raw.artworkUploadIds && typeof raw.artworkUploadIds === 'object')
        ? (raw.artworkUploadIds as Record<string, string>)
        : {};
      const artIds = Object.values(artworkMap).filter(Boolean);
      const refIds = Array.isArray(raw.referenceUploadIds) ? raw.referenceUploadIds.filter(Boolean) : [];

      const verifiedArt = await this.developerArtworkService.resolveVerifiedUploadsForCustomer(
        artIds,
        applicationId,
        customerId,
        'ARTWORK',
      );
      const verifiedRef = await this.developerArtworkService.resolveVerifiedUploadsForCustomer(
        refIds,
        applicationId,
        customerId,
        'REFERENCE',
      );
      allUploadIds.push(...artIds, ...refIds);

      if (product.artworkRequirement === 'REQUIRED' && verifiedArt.length === 0 && !raw.hasDesignService) {
        throw new BadRequestException({
          code: 'ARTWORK_REQUIRED',
          message: `Verified artwork upload (or design service) is required for '${product.name}'.`,
        });
      }

      const quote = await this.pricingService.calculateQuote({
        productId: product.id,
        quantity: Number(raw.quantity),
        fieldValues: raw.fieldValues || undefined,
        variantLines: raw.variantLines || undefined,
        hasArtwork: verifiedArt.length > 0,
        hasDesignService: Boolean(raw.hasDesignService),
        hasReferenceImage: verifiedRef.length > 0,
        deliveryMethod,
      });

      subtotal += quote.subtotal;
      if (quote.productionDays > maxProductionDays) {
        maxProductionDays = quote.productionDays;
      }

      const artworkFilesPayload: Record<string, any> = {};
      for (const [slotKey, upId] of Object.entries(artworkMap)) {
        const asset = verifiedArt.find((a) => a.id === upId);
        if (asset) {
          artworkFilesPayload[slotKey] = {
            fileUrl: `/api/v1/storage/private/${asset.storageKey}`,
            storageKey: asset.storageKey,
            originalFileName: asset.originalFileName,
            mimeType: asset.detectedMimeType || asset.declaredMimeType,
            fileSize: asset.fileSize,
            width: asset.widthPixels,
            height: asset.heightPixels,
            actualMegapixels: asset.actualMegapixels,
            qualityStatus: asset.qualityStatus,
            slotLabel: slotKey,
          };
        }
      }

      evaluatedItems.push({
        productId: product.id,
        sku: product.sku,
        productName: product.name,
        quantity: quote.quantity,
        unitPrice: quote.unitPrice,
        subtotal: quote.subtotal,
        artworkFee: quote.artworkFee,
        designServiceFee: quote.designServiceFee,
        additionalChargesTotal: quote.additionalChargesTotal || 0,
        discountAmount: quote.discountAmount,
        productionDays: quote.productionDays,
        fieldValues: raw.fieldValues || {},
        variantLines: raw.variantLines || null,
        hasDesignService: Boolean(raw.hasDesignService),
        designBrief: raw.designBrief || null,
        jobName: raw.jobName || null,
        artworkUploadIds: artworkMap,
        referenceUploadIds: refIds,
        artworkFilesPayload: Object.keys(artworkFilesPayload).length > 0 ? artworkFilesPayload : null,
        primaryReferencePayload: verifiedRef[0]
          ? {
              fileUrl: `/api/v1/storage/private/${verifiedRef[0].storageKey}`,
              storageKey: verifiedRef[0].storageKey,
              originalFileName: verifiedRef[0].originalFileName,
              mimeType: verifiedRef[0].detectedMimeType || verifiedRef[0].declaredMimeType,
              fileSize: verifiedRef[0].fileSize,
            }
          : null,
      });
    }

    subtotal = Math.round(subtotal * 100) / 100;
    const totalOrderQty = evaluatedItems.reduce((acc, it) => acc + Number(it.quantity || 1), 0);

    const shippingBreakdown = await this.shippingCalculatorService.calculateShipping({
      productId: evaluatedItems[0]?.productId,
      quantity: totalOrderQty,
      destinationPincode: shippingAddress?.postalCode,
      orderSubtotal: subtotal,
      deliveryMethod,
      items: evaluatedItems.map((it) => ({ productId: it.productId, quantity: it.quantity })),
    });

    const shipTax = await this.shippingGstService.calculateShippingAndTax(
      subtotal,
      shippingAddress?.postalCode,
      deliveryMethod,
      false,
    );

    const shippingAmount = shippingAddress?.postalCode ? shippingBreakdown.finalShippingAmount : 0;
    const taxAmount = shipTax.gstAmount;
    const grandTotal = Math.round((subtotal + taxAmount + shippingAmount) * 100) / 100;
    const payableNow = paymentMode === 'SPLIT_50' ? Math.round((grandTotal / 2) * 100) / 100 : grandTotal;

    return {
      customerId,
      deliveryMethod,
      paymentMode,
      shippingAddressId: shippingAddress?.id || null,
      billingAddressId: billingAddress?.id || null,
      shippingAddress: shippingAddress
        ? {
            contactName: shippingAddress.contactName,
            phone: shippingAddress.phone,
            street: shippingAddress.street,
            city: shippingAddress.city,
            state: shippingAddress.state,
            postalCode: shippingAddress.postalCode,
            country: shippingAddress.country || 'India',
          }
        : null,
      billingAddress: billingAddress
        ? {
            contactName: billingAddress.contactName,
            phone: billingAddress.phone,
            street: billingAddress.street,
            city: billingAddress.city,
            state: billingAddress.state,
            postalCode: billingAddress.postalCode,
            country: billingAddress.country || 'India',
          }
        : null,
      items: evaluatedItems,
      uploadIds: Array.from(new Set(allUploadIds)),
      totals: {
        subtotal,
        shippingAmount,
        taxAmount,
        gstRatePercent: shipTax.gstRatePercent,
        grandTotal,
        payableNow,
        currency: 'INR',
        estimatedProductionDays: maxProductionDays,
        estimatedTransitDays:
          deliveryMethod === 'STORE_PICKUP'
            ? '0 business days (Plant pickup)'
            : shippingBreakdown.pincodeLocation?.estimatedDays || shippingBreakdown.zone?.estimatedDeliveryDays || null,
      },
      customerNotes: customerNotes?.trim() || null,
    };
  }

  async previewOrder(
    customerToken: string | undefined,
    dto: DeveloperOrderPreviewRequestDto,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    const { customerId } = await this.developerOrdersService.resolveVerifiedCustomerSession(customerToken, devCtx);
    const deliveryMethod = dto.deliveryMethod || 'COURIER';
    const paymentMode = dto.paymentMode || 'FULL';

    let cartId: string | null = null;
    let rawItems: any[] = [];

    if (dto.items && dto.items.length > 0) {
      rawItems = dto.items;
    } else {
      const cart = dto.cartId
        ? await this.prisma.developerCart.findUnique({
            where: { id: dto.cartId },
            include: { items: { orderBy: { createdAt: 'asc' } } },
          })
        : await this.prisma.developerCart.findFirst({
            where: { applicationId: devCtx.applicationId, customerId, status: 'ACTIVE' },
            include: { items: { orderBy: { createdAt: 'asc' } } },
          });

      if (!cart || cart.applicationId !== devCtx.applicationId || cart.customerId !== customerId) {
        throw new NotFoundException('Active shopping cart not found.');
      }
      if (!cart.items || cart.items.length === 0) {
        throw new BadRequestException('Shopping cart is empty.');
      }
      cartId = cart.id;
      rawItems = cart.items;
    }

    const snapshot = await this.buildAuthoritativeSnapshot(
      customerId,
      devCtx.applicationId,
      rawItems,
      dto.shippingAddressId,
      dto.billingAddressId,
      deliveryMethod,
      paymentMode,
      dto.customerNotes,
    );

    const confirmationHash = this.computeConfirmationHash(snapshot);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 min preview validity

    const preview = await this.prisma.developerOrderPreview.create({
      data: {
        applicationId: devCtx.applicationId,
        customerId,
        cartId,
        confirmationHash,
        payloadSnapshot: snapshot as any,
        grandTotal: snapshot.totals.grandTotal,
        currency: 'INR',
        status: 'PENDING',
        expiresAt,
      },
    });

    return {
      previewId: preview.id,
      confirmationHash,
      status: preview.status,
      expiresAt: expiresAt.toISOString(),
      deliveryMethod,
      paymentMode,
      items: snapshot.items.map((it: any) => ({
        productId: it.productId,
        sku: it.sku,
        productName: it.productName,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        subtotal: it.subtotal,
        artworkFee: it.artworkFee,
        designServiceFee: it.designServiceFee,
        productionDays: it.productionDays,
      })),
      totals: snapshot.totals,
      confirmationInstruction:
        'Present this authoritative breakdown to the customer and obtain explicit confirmation before calling POST /api/v1/developer/orders with previewId, confirmationHash, customerConfirmed: true, and an Idempotency-Key header.',
    };
  }

  async createConfirmedOrder(
    customerToken: string | undefined,
    idempotencyKeyHeader: string | undefined,
    dto: DeveloperCreateOrderRequestDto,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    const { customerId } = await this.developerOrdersService.resolveVerifiedCustomerSession(customerToken, devCtx);

    const idempotencyKey = (idempotencyKeyHeader || '').trim();
    if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 128) {
      throw new BadRequestException({
        code: 'IDEMPOTENCY_KEY_REQUIRED',
        message: 'Idempotency-Key header (8–128 characters) is strictly required for order creation.',
      });
    }

    if (dto.customerConfirmed !== true) {
      throw new BadRequestException({
        code: 'CUSTOMER_CONFIRMATION_REQUIRED',
        message: 'Explicit customerConfirmed: true is required to commit an order.',
      });
    }

    const requestHash = crypto
      .createHash('sha256')
      .update(JSON.stringify({ customerId, previewId: dto.previewId, confirmationHash: dto.confirmationHash }))
      .digest('hex');

    // 1. Atomic Idempotency Claim (unique constraint on (applicationId, idempotencyKey))
    let idempRecord: any;
    try {
      idempRecord = await this.prisma.developerIdempotencyKey.create({
        data: {
          applicationId: devCtx.applicationId,
          idempotencyKey,
          operation: 'createConfirmedOrder',
          requestHash,
          status: 'IN_PROGRESS',
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });
    } catch (err: any) {
      if (err?.code === 'P2002' || String(err?.message || '').toLowerCase().includes('unique')) {
        const existing = await this.prisma.developerIdempotencyKey.findUnique({
          where: {
            applicationId_idempotencyKey: {
              applicationId: devCtx.applicationId,
              idempotencyKey,
            },
          },
        });
        if (!existing) throw err;
        if (existing.requestHash !== requestHash) {
          throw new ConflictException({
            code: 'IDEMPOTENCY_KEY_REUSED',
            message: 'Idempotency-Key was already used with different order parameters.',
          });
        }
        if (existing.status === 'COMPLETED' && existing.responseBody) {
          return { ...(existing.responseBody as any), idempotentReplay: true };
        }
        throw new ConflictException({
          code: 'IDEMPOTENCY_IN_PROGRESS',
          message: 'An order creation request with this Idempotency-Key is currently being processed.',
        });
      }
      throw err;
    }

    try {
      // 2. Validate Preview Ownership, Expiry, Status & Confirmation Hash
      const preview = await this.prisma.developerOrderPreview.findUnique({ where: { id: dto.previewId } });
      if (!preview) {
        throw new NotFoundException({ code: 'PREVIEW_NOT_FOUND', message: `Order preview '${dto.previewId}' not found.` });
      }
      if (preview.applicationId !== devCtx.applicationId || preview.customerId !== customerId) {
        throw new ForbiddenException({ code: 'PREVIEW_OWNERSHIP_DENIED', message: 'Preview does not belong to this customer.' });
      }
      if (preview.status === 'CONFIRMED') {
        throw new ConflictException({ code: 'PREVIEW_ALREADY_CONFIRMED', message: 'This order preview has already been committed.' });
      }
      if (preview.expiresAt.getTime() <= Date.now()) {
        await this.prisma.developerOrderPreview.update({ where: { id: preview.id }, data: { status: 'EXPIRED' } });
        throw new ConflictException({ code: 'PREVIEW_EXPIRED', message: 'Order preview expired. Generate a fresh preview and obtain customer confirmation.' });
      }
      if (preview.confirmationHash !== dto.confirmationHash) {
        throw new ConflictException({
          code: 'CONFIRMATION_HASH_MISMATCH',
          message: 'confirmationHash does not match the server-authoritative preview.',
        });
      }

      // 3. Revalidate live pricing, inventory, artwork, and shipping before committing
      const snap = preview.payloadSnapshot as any;
      const freshSnapshot = await this.buildAuthoritativeSnapshot(
        customerId,
        devCtx.applicationId,
        snap.items,
        snap.shippingAddressId || undefined,
        snap.billingAddressId || undefined,
        snap.deliveryMethod,
        snap.paymentMode,
        snap.customerNotes || undefined,
      );
      const freshHash = this.computeConfirmationHash(freshSnapshot);

      if (freshHash !== preview.confirmationHash) {
        await this.prisma.developerOrderPreview.update({ where: { id: preview.id }, data: { status: 'STALE' } });
        throw new ConflictException({
          code: 'PREVIEW_STALE',
          message:
            'Pricing, shipping, or product availability changed since preview was generated. Please generate a new preview and obtain renewed customer confirmation.',
          previousGrandTotal: Number(preview.grandTotal),
          currentGrandTotal: freshSnapshot.totals.grandTotal,
        });
      }

      // 4. Commit Order through existing authoritative OrdersService (enters exact same ERP workflow)
      const customer = await this.prisma.customer.findUnique({ where: { id: customerId } });
      if (!customer) throw new NotFoundException('Customer not found.');

      const createdOrder = await this.ordersService.createOrder(
        {
          customerId: customer.id,
          customer: {
            fullName: customer.fullName,
            email: customer.email,
            phone: customer.phone,
            companyName: customer.companyName || undefined,
            gstin: customer.gstin || undefined,
          },
          sourceChannel: OrderChannel.WEBSITE,
          deliveryMethod:
            freshSnapshot.deliveryMethod === 'STORE_PICKUP'
              ? DeliveryMethod.STORE_PICKUP
              : DeliveryMethod.COURIER,
          paymentMode: freshSnapshot.paymentMode,
          deferPaymentConfirmation: true,
          shippingAddress: freshSnapshot.shippingAddress || undefined,
          billingAddress: freshSnapshot.billingAddress || undefined,
          customerNotes: freshSnapshot.customerNotes || undefined,
          idempotencyKey: `dev:${devCtx.applicationId}:${idempotencyKey}`,
          items: freshSnapshot.items.map((it: any) => ({
            productId: it.productId,
            sku: it.sku,
            productName: it.productName,
            quantity: it.quantity,
            fieldValues: it.fieldValues,
            variantLines: it.variantLines || undefined,
            artworkFiles: it.artworkFilesPayload || undefined,
            referenceImage: it.primaryReferencePayload || undefined,
            hasDesignService: Boolean(it.hasDesignService),
            selectedDesignService: Boolean(it.hasDesignService),
            designNotes: it.designBrief || undefined,
            designBrief: it.hasDesignService
              ? {
                  customerName: customer.fullName || 'Customer',
                  mobileNumber: (customer.phone || '').replace(/[^0-9]/g, '').length >= 10 ? customer.phone : '9999999999',
                  designType: it.productName || 'Print Design',
                  designRequirement:
                    (it.designBrief && String(it.designBrief).trim()) ||
                    `Design service requested via Developer API for ${it.productName}`,
                  requestedCompletionDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                  ...(customer.companyName ? { companyBrand: customer.companyName } : {}),
                }
              : undefined,
            jobName: it.jobName || undefined,
          })),
        },
        customer.userId || undefined,
      );

      // 5. Mark preview CONFIRMED, cart CONVERTED, uploads ATTACHED, and record developer origin audit trail
      await Promise.all([
        this.prisma.developerOrderPreview.update({
          where: { id: preview.id },
          data: { status: 'CONFIRMED', orderId: createdOrder.id },
        }),
        preview.cartId
          ? this.prisma.developerCart.update({
              where: { id: preview.cartId },
              data: { status: 'CONVERTED' },
            })
          : Promise.resolve(),
        freshSnapshot.uploadIds.length > 0
          ? this.prisma.developerUploadAsset.updateMany({
              where: { id: { in: freshSnapshot.uploadIds } },
              data: { status: 'ATTACHED' },
            })
          : Promise.resolve(),
        this.auditService.log({
          actorId: customer.userId || undefined,
          action: 'DEVELOPER_CREATE_ORDER',
          entity: 'Order',
          entityId: createdOrder.id,
          orderId: createdOrder.id,
          newState: {
            orderNumber: createdOrder.orderNumber,
            applicationId: devCtx.applicationId,
            applicationName: devCtx.applicationName,
            requestId: devCtx.requestId,
            previewId: preview.id,
            idempotencyKey,
          },
          reason: `Order created via Developer Platform app '${devCtx.applicationName}' (req=${devCtx.requestId})`,
        }),
      ]);

      const safeResponse = {
        orderId: createdOrder.id,
        orderNumber: createdOrder.orderNumber,
        status: createdOrder.status,
        customerStatus: createdOrder.customerStatus,
        paymentStatus: createdOrder.paymentStatus,
        totals: {
          subtotal: Number(createdOrder.subtotal),
          taxAmount: Number(createdOrder.taxAmount),
          shippingAmount: Number(createdOrder.shippingAmount),
          totalAmount: Number(createdOrder.totalAmount),
          balanceAmount: Number(createdOrder.balanceAmount),
          currency: 'INR',
        },
        originatingApplicationId: devCtx.applicationId,
        requestId: devCtx.requestId,
        createdAt: createdOrder.createdAt ? new Date(createdOrder.createdAt).toISOString() : new Date().toISOString(),
      };

      await this.prisma.developerIdempotencyKey.update({
        where: { id: idempRecord.id },
        data: { status: 'COMPLETED', responseStatus: 201, responseBody: safeResponse as any },
      });

      return safeResponse;
    } catch (err) {
      await this.prisma.developerIdempotencyKey
        .delete({ where: { id: idempRecord.id } })
        .catch(() => {});
      throw err;
    }
  }

  async cancelOrder(
    orderNumber: string,
    customerToken: string | undefined,
    dto: DeveloperCancelOrderDto,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    if (dto.customerConfirmed !== true) {
      throw new BadRequestException('Explicit customerConfirmed: true is required to cancel an order.');
    }
    const { customerId } = await this.developerOrdersService.resolveVerifiedCustomerSession(customerToken, devCtx);
    const customer = await this.prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) throw new NotFoundException('Customer not found.');

    const cancelled = await this.ordersService.cancelOrder(orderNumber, dto.reason, {
      sub: customer.userId || customer.id,
      email: customer.email,
      role: UserRole.CUSTOMER,
      customerId: customer.id,
    });

    return {
      orderNumber: cancelled.orderNumber,
      status: cancelled.status,
      customerStatus: cancelled.customerStatus,
      canCancel: false,
      cancelledAt: new Date().toISOString(),
    };
  }
}
