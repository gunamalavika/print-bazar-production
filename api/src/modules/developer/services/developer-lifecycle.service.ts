import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ArtworkService } from '../../artwork/artwork.service';
import { PaymentsService } from '../../payments/payments.service';
import { InvoicesService } from '../../invoices/invoices.service';
import { S3StorageService } from '../../storage/s3-storage.service';
import { DeveloperOrdersService } from './developer-orders.service';
import { DeveloperArtworkService } from './developer-artwork.service';
import { AuthenticatedDeveloperContext } from '../security/developer-decorators';
import {
  DeveloperDesignBriefDto,
  DeveloperApproveProofDto,
  DeveloperRequestRevisionDto,
  DeveloperCreatePaymentSessionDto,
} from '../dto/developer-v11.dto';
import { CUSTOMER_STATUS_LABELS, CustomerVisibleStatus } from '../../../common/types/workflow';
import { UserRole } from '../../../common/types/roles';
import { PaymentMethod } from '@prisma/client';

@Injectable()
export class DeveloperLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly artworkService: ArtworkService,
    private readonly paymentsService: PaymentsService,
    private readonly invoicesService: InvoicesService,
    private readonly s3Storage: S3StorageService,
    private readonly developerOrdersService: DeveloperOrdersService,
    private readonly developerArtworkService: DeveloperArtworkService,
  ) {}

  private async resolveOwnedOrder(
    orderNumber: string,
    customerToken: string | undefined,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    const { customerId } = await this.developerOrdersService.resolveVerifiedCustomerSession(customerToken, devCtx);
    const order = await this.prisma.order.findFirst({
      where: { OR: [{ orderNumber }, { id: orderNumber }] },
      include: {
        customer: true,
        items: {
          include: {
            artworkVersions: { orderBy: { versionNumber: 'desc' } },
          },
        },
        payments: { orderBy: { createdAt: 'desc' } },
        invoices: { orderBy: { issuedAt: 'desc' } },
        packages: { include: { shipment: true } },
        statusHistory: { orderBy: { createdAt: 'desc' }, take: 25 },
      },
    });

    if (!order) {
      throw new NotFoundException({ code: 'ORDER_NOT_FOUND', message: `Order '${orderNumber}' not found.` });
    }
    if (order.customerId !== customerId) {
      throw new ForbiddenException({
        code: 'ORDER_OWNERSHIP_DENIED',
        message: 'You are not authorized to access this order.',
      });
    }
    return { order, customerId };
  }

  // ==========================================
  // DESIGN BRIEF & PROOF APPROVAL
  // ==========================================

  async submitDesignBrief(
    orderNumber: string,
    customerToken: string | undefined,
    dto: DeveloperDesignBriefDto,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    const { order, customerId } = await this.resolveOwnedOrder(orderNumber, customerToken, devCtx);
    const targetItem = dto.orderItemId
      ? order.items.find((it) => it.id === dto.orderItemId)
      : order.items[0];
    if (!targetItem) {
      throw new NotFoundException('Target order item not found.');
    }

    const verifiedRefs = dto.referenceUploadIds?.length
      ? await this.developerArtworkService.resolveVerifiedUploadsForCustomer(
          dto.referenceUploadIds,
          devCtx.applicationId,
          customerId,
          'REFERENCE',
        )
      : [];

    const prevSpecs = (targetItem.specifications as Record<string, any>) || {};
    const nextSpecs = {
      ...prevSpecs,
      designNotes: dto.designBrief.trim(),
      selectedDesignService: true,
      ...(verifiedRefs.length > 0
        ? {
            referenceImageUrl: `/api/v1/storage/private/${verifiedRefs[0].storageKey}`,
            referenceFiles: verifiedRefs.map((r) => ({
              uploadId: r.id,
              storageKey: r.storageKey,
              originalFileName: r.originalFileName,
              mimeType: r.detectedMimeType || r.declaredMimeType,
            })),
          }
        : {}),
    };

    await this.prisma.orderItem.update({
      where: { id: targetItem.id },
      data: {
        designNotes: dto.designBrief.trim(),
        specifications: nextSpecs as any,
      },
    });

    if (verifiedRefs.length > 0) {
      await this.prisma.developerUploadAsset.updateMany({
        where: { id: { in: verifiedRefs.map((r) => r.id) } },
        data: { status: 'ATTACHED' },
      });
    }

    return {
      success: true,
      orderNumber: order.orderNumber,
      orderItemId: targetItem.id,
      attachedReferenceCount: verifiedRefs.length,
      message: 'Design brief recorded for prepress/design team review.',
    };
  }

  async getOrderArtworkStatus(
    orderNumber: string,
    customerToken: string | undefined,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    const { order } = await this.resolveOwnedOrder(orderNumber, customerToken, devCtx);
    const items = await Promise.all(
      order.items.map(async (item) => {
        const versions = await Promise.all(
          (item.artworkVersions || []).map(async (v) => {
            const signed = await this.s3Storage
              .resolveAuthorizedFileUrl(v.storageKey, {
                downloadFileName: v.originalFileName || undefined,
                inline: true,
              })
              .catch(() => null);
            return {
              artworkVersionId: v.id,
              versionNumber: v.versionNumber,
              originalFileName: v.originalFileName,
              status: v.status,
              isApproved: v.isApproved,
              qualityStatus: v.qualityStatus,
              proofUrl: signed || null,
              prepressNotes: v.prepressNotes || null,
              createdAt: v.createdAt.toISOString(),
            };
          }),
        );

        return {
          orderItemId: item.id,
          productName: item.productName,
          approvedArtworkVersionId: item.approvedArtworkVersionId || null,
          versions,
        };
      }),
    );

    return {
      orderNumber: order.orderNumber,
      customerStatus: order.customerStatus,
      items,
    };
  }

  async approveProof(
    orderNumber: string,
    artworkVersionId: string,
    customerToken: string | undefined,
    dto: DeveloperApproveProofDto,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    if (dto.customerConfirmed !== true) {
      throw new BadRequestException('Explicit customerConfirmed: true is required to approve a proof version.');
    }
    const { order } = await this.resolveOwnedOrder(orderNumber, customerToken, devCtx);
    const matchingItem = order.items.find((it) =>
      it.artworkVersions.some((v) => v.id === artworkVersionId),
    );
    if (!matchingItem) {
      throw new NotFoundException(`Artwork proof version '${artworkVersionId}' not found on order '${orderNumber}'.`);
    }

    const result = await this.artworkService.approveProof(
      {
        orderItemId: matchingItem.id,
        artworkVersionId,
        customerNotes: dto.customerNotes,
        ipAddress: devCtx.clientIp,
      },
      order.customer?.userId || order.customerId,
    );

    return {
      success: true,
      orderNumber: order.orderNumber,
      artworkVersionId,
      status: result?.status || 'APPROVED',
      approvedAt: new Date().toISOString(),
    };
  }

  async requestRevision(
    orderNumber: string,
    artworkVersionId: string,
    customerToken: string | undefined,
    dto: DeveloperRequestRevisionDto,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    const { order } = await this.resolveOwnedOrder(orderNumber, customerToken, devCtx);
    const matchingItem = order.items.find((it) =>
      it.artworkVersions.some((v) => v.id === artworkVersionId),
    );
    if (!matchingItem) {
      throw new NotFoundException(`Artwork proof version '${artworkVersionId}' not found on order '${orderNumber}'.`);
    }

    await this.artworkService.requestRevision(
      {
        orderItemId: matchingItem.id,
        artworkVersionId,
        revisionFeedback: dto.revisionFeedback,
      },
      order.customer?.userId || order.customerId,
    );

    return {
      success: true,
      orderNumber: order.orderNumber,
      artworkVersionId,
      status: 'REVISION_REQUESTED',
      requestedAt: new Date().toISOString(),
    };
  }

  // ==========================================
  // PAYMENTS & INVOICES (NEVER MARKS PAID DIRECTLY)
  // ==========================================

  async createPaymentSession(
    orderNumber: string,
    customerToken: string | undefined,
    dto: DeveloperCreatePaymentSessionDto,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    const { order } = await this.resolveOwnedOrder(orderNumber, customerToken, devCtx);
    if (order.paymentStatus === 'PAID' || Number(order.balanceAmount) <= 0) {
      throw new BadRequestException({
        code: 'ORDER_ALREADY_PAID',
        message: `Order '${order.orderNumber}' has no outstanding balance.`,
      });
    }

    const intent = await this.paymentsService.createPaymentIntent(
      {
        orderId: order.id,
        method: (dto?.method as PaymentMethod) || PaymentMethod.RAZORPAY,
      },
      order.customer?.userId || undefined,
    );

    return {
      orderNumber: order.orderNumber,
      paymentId: intent.paymentId,
      gateway: 'RAZORPAY',
      razorpayOrderId: intent.razorpayOrderId,
      razorpayKeyId: intent.keyId, // Public checkout key ID ONLY; never exposes secret
      amountPaise: intent.amount,
      amountInr: Math.round((intent.amount / 100) * 100) / 100,
      currency: intent.currency,
      note: 'Payment confirmation occurs exclusively via verified Razorpay gateway signature/webhook or authorized Finance ERP settlement.',
    };
  }

  async getOrderPayments(
    orderNumber: string,
    customerToken: string | undefined,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    const { order } = await this.resolveOwnedOrder(orderNumber, customerToken, devCtx);
    return {
      orderNumber: order.orderNumber,
      paymentStatus: order.paymentStatus,
      totalAmount: Number(order.totalAmount),
      paidAmount: Number(order.paidAmount),
      balanceAmount: Number(order.balanceAmount),
      currency: 'INR',
      transactions: (order.payments || []).map((p) => ({
        transactionId: p.transactionId,
        amount: Number(p.amount),
        currency: p.currency,
        method: p.method,
        status: p.status,
        capturedAt: p.capturedAt ? p.capturedAt.toISOString() : null,
        createdAt: p.createdAt.toISOString(),
      })),
    };
  }

  async listOrderInvoices(
    orderNumber: string,
    customerToken: string | undefined,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    const { order } = await this.resolveOwnedOrder(orderNumber, customerToken, devCtx);
    return {
      orderNumber: order.orderNumber,
      invoices: (order.invoices || []).map((inv) => ({
        invoiceNumber: inv.invoiceNumber,
        subtotal: Number(inv.subtotal),
        shippingAmount: Number(inv.shippingAmount),
        cgst: Number(inv.cgst),
        sgst: Number(inv.sgst),
        igst: Number(inv.igst),
        totalTax: Number(inv.totalTax),
        grandTotal: Number(inv.grandTotal),
        issuedAt: inv.issuedAt.toISOString(),
        detailPath: `/api/v1/developer/invoices/${encodeURIComponent(inv.invoiceNumber)}`,
      })),
    };
  }

  async getInvoiceDetail(
    invoiceNumber: string,
    customerToken: string | undefined,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    const { customerId } = await this.developerOrdersService.resolveVerifiedCustomerSession(customerToken, devCtx);
    const customer = await this.prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) throw new NotFoundException('Customer not found.');

    const invoice = await this.invoicesService.getInvoiceByNumber(invoiceNumber, {
      sub: customer.userId || customer.id,
      email: customer.email,
      role: UserRole.CUSTOMER,
      customerId: customer.id,
    });

    let pdfDownloadUrl: string | null = null;
    if (invoice.pdfUrl) {
      pdfDownloadUrl = await this.s3Storage
        .resolveAuthorizedFileUrl(invoice.pdfUrl, {
          downloadFileName: `${invoice.invoiceNumber}.pdf`,
          inline: false,
        })
        .catch(() => null);
    }

    return {
      invoiceNumber: invoice.invoiceNumber,
      orderNumber: invoice.order?.orderNumber || null,
      customerGstin: invoice.customerGstin || null,
      subtotal: Number(invoice.subtotal),
      shippingAmount: Number(invoice.shippingAmount),
      cgst: Number(invoice.cgst),
      sgst: Number(invoice.sgst),
      igst: Number(invoice.igst),
      totalTax: Number(invoice.totalTax),
      grandTotal: Number(invoice.grandTotal),
      currency: 'INR',
      issuedAt: invoice.issuedAt.toISOString(),
      pdfDownloadUrl,
    };
  }

  // ==========================================
  // PRODUCTION PROGRESS & SHIPMENT TRACKING
  // ==========================================

  async getOrderProgress(
    orderNumber: string,
    customerToken: string | undefined,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    const { order } = await this.resolveOwnedOrder(orderNumber, customerToken, devCtx);
    const cs = order.customerStatus as CustomerVisibleStatus;
    return {
      orderNumber: order.orderNumber,
      customerStatus: cs,
      customerStatusLabel: CUSTOMER_STATUS_LABELS[cs] || cs,
      productionStatus: order.status,
      estimatedReadyDate: order.dueAt ? order.dueAt.toISOString() : null,
      timeline: (order.statusHistory || []).map((h) => ({
        status: h.toStatus,
        timestamp: h.createdAt.toISOString(),
      })),
    };
  }

  async getOrderShipmentTracking(
    orderNumber: string,
    customerToken: string | undefined,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    const { order } = await this.resolveOwnedOrder(orderNumber, customerToken, devCtx);
    const shipments = (order.packages || [])
      .filter((p) => p.shipment)
      .map((p) => ({
        packageNumber: p.packageNumber,
        packageStatus: p.status,
        courierName: p.shipment!.courierName,
        awbNumber: p.shipment!.awbNumber,
        trackingUrl: p.shipment!.trackingUrl || null,
        shipmentStatus: p.shipment!.status,
        dispatchedAt: p.shipment!.dispatchedAt ? p.shipment!.dispatchedAt.toISOString() : null,
        deliveredAt: p.shipment!.deliveredAt ? p.shipment!.deliveredAt.toISOString() : null,
      }));

    return {
      orderNumber: order.orderNumber,
      deliveryMethod: order.deliveryMethod,
      estimatedReadyDate: order.dueAt ? order.dueAt.toISOString() : null,
      shipments,
    };
  }
}
