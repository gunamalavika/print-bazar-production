import {
  Injectable,
  BadRequestException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PaymentStatus, PaymentMethod, OrderStatus, CustomerVisibleStatus, JobCardStatus, Prisma } from '@prisma/client';
import * as crypto from 'crypto';

export interface CreatePaymentIntentDto {
  orderId: string;
  method?: PaymentMethod;
}

export interface VerifyPaymentDto {
  orderId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

export interface ManualPaymentDto {
  orderId: string;
  amount: number;
  method: PaymentMethod;
  referenceNumber: string;
  notes?: string;
}

export interface FinanceBoardFiltersDto {
  search?: string;
  paymentStatus?: string;
  method?: string;
  priority?: string;
}

import { WorkflowStateService } from '../workflow/workflow-state.service';
import { isRazorpayConfigured } from '../../common/config/env.validation';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const Razorpay = require('razorpay');

function timingSafeEqualHex(aHex: string, bHex: string): boolean {
  if (!aHex || !bHex || !/^[0-9a-fA-F]+$/.test(aHex) || !/^[0-9a-fA-F]+$/.test(bHex)) {
    return false;
  }
  const a = Buffer.from(aHex.toLowerCase(), 'hex');
  const b = Buffer.from(bHex.toLowerCase(), 'hex');
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly eventEmitter: EventEmitter2,
    private readonly workflowState: WorkflowStateService,
  ) {}

  private assertRazorpayActive(): { keyId: string; keySecret: string } {
    const check = isRazorpayConfigured(process.env);
    if (!check.configured) {
      throw new BadRequestException(
        `Online payment gateway is unavailable: ${check.reason || 'Razorpay is not configured.'}`,
      );
    }
    return {
      keyId: String(process.env.RAZORPAY_KEY_ID).trim(),
      keySecret: String(process.env.RAZORPAY_KEY_SECRET).trim(),
    };
  }

  /**
   * Get live Finance & Accounts Kanban Board data with telemetry metrics
   */
  async getFinanceBoard(filters: FinanceBoardFiltersDto) {
    const where: Prisma.OrderWhereInput = {
      ...(filters.priority && filters.priority !== 'ALL' ? { priority: filters.priority as any } : {}),
      ...(filters.paymentStatus && filters.paymentStatus !== 'ALL' ? { paymentStatus: filters.paymentStatus as any } : {}),
      ...(filters.search
        ? {
            OR: [
              { orderNumber: { contains: filters.search, mode: 'insensitive' } },
              { customer: { fullName: { contains: filters.search, mode: 'insensitive' } } },
              { payments: { some: { transactionId: { contains: filters.search, mode: 'insensitive' } } } },
              { invoices: { some: { invoiceNumber: { contains: filters.search, mode: 'insensitive' } } } },
            ],
          }
        : {}),
    };

    const orders = await this.prisma.order.findMany({
      where,
      include: {
        customer: { select: { id: true, fullName: true, email: true, phone: true } },
        items: {
          select: {
            id: true,
            productName: true,
            sku: true,
            quantity: true,
            totalPrice: true,
            specifications: true,
          },
        },
        payments: {
          orderBy: { createdAt: 'desc' },
        },
        invoices: {
          orderBy: { issuedAt: 'desc' },
        },
        qcChecklists: {
          orderBy: { createdAt: 'desc' },
        },
        jobCards: {
          select: { id: true, status: true, currentStation: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Calculate real-time financial telemetry
    let totalGrossBilling = 0;
    let gstCollected = 0;
    let settledAmount = 0;
    let pendingAmount = 0;
    let corporateCreditAmount = 0;
    let overdueAmount = 0;

    let pendingCount = 0;
    let corporateCount = 0;
    let settledCount = 0;
    let overdueCount = 0;

    const cards = orders.map((order) => {
      const total = Number(order.totalAmount);
      const paid = Number(order.paidAmount);
      const balance = Number(order.balanceAmount);
      const tax = Number(order.taxAmount);

      totalGrossBilling += total;
      gstCollected += tax;

      const latestPayment = order.payments[0];
      const latestInvoice = order.invoices[0];

      // Check if Final QC has passed for this order
      const finalQcCheck = order.qcChecklists?.find(
        (qc) => qc.type === 'FINAL_QC' && qc.outcome === 'PASS',
      );
      const finalQcPassed = !!finalQcCheck || order.status === OrderStatus.PACKING || order.status === OrderStatus.READY_FOR_DISPATCH;
      const packingBlocked = finalQcPassed && balance > 0;

      // Determine finance column status:
      // 1. SETTLED (100% paid)
      // 2. CORPORATE_CREDIT (B2B Net-30 terms)
      // 3. OVERDUE (dueAt < now and unpaid)
      // 4. PAYMENT_PENDING (unpaid/partially paid)
      let financeStatus = 'PAYMENT_PENDING';
      const isOverdue = order.dueAt && new Date(order.dueAt) < new Date() && balance > 0;

      if (order.paymentStatus === PaymentStatus.PAID || balance <= 0) {
        financeStatus = 'SETTLED';
        settledAmount += paid;
        settledCount++;
      } else if (isOverdue) {
        financeStatus = 'OVERDUE';
        overdueAmount += balance;
        overdueCount++;
      } else if (
        latestPayment?.method === PaymentMethod.CORPORATE_CREDIT ||
        order.customerNotes?.toLowerCase().includes('credit') ||
        order.customerNotes?.toLowerCase().includes('net-30')
      ) {
        financeStatus = 'CORPORATE_CREDIT';
        corporateCreditAmount += balance;
        corporateCount++;
      } else {
        financeStatus = 'PAYMENT_PENDING';
        pendingAmount += balance;
        pendingCount++;
      }

      return {
        id: order.id,
        orderId: order.id,
        orderNumber: order.orderNumber,
        customerName: order.customer?.fullName || 'Customer',
        customerEmail: order.customer?.email,
        customerPhone: order.customer?.phone,
        productName: order.items[0]?.productName || 'Print Job',
        quantity: order.items[0]?.quantity || 100,
        subtotal: Number(order.subtotal),
        taxAmount: tax,
        totalAmount: total,
        paidAmount: paid,
        balanceAmount: balance,
        paymentStatus: order.paymentStatus,
        financeStatus,
        finalQcPassed,
        packingBlocked,
        paymentMethod: latestPayment?.method || (order.paymentStatus === 'PAID' ? 'RAZORPAY' : 'PENDING'),
        transactionId: latestPayment?.transactionId,
        invoiceNumber: latestInvoice?.invoiceNumber,
        invoicePdfUrl: latestInvoice?.pdfUrl,
        priority: order.priority,
        slaStatus: order.slaStatus,
        createdAt: order.createdAt.toISOString(),
        dueAt: order.dueAt ? order.dueAt.toISOString() : undefined,
      };
    });

    const collectionRate = totalGrossBilling > 0 ? Math.round((settledAmount / totalGrossBilling) * 100) : 100;

    return {
      metrics: {
        totalGrossBilling,
        gstCollected,
        settledAmount,
        pendingAmount,
        corporateCreditAmount,
        overdueAmount,
        collectionRate,
        pendingCount,
        corporateCount,
        settledCount,
        overdueCount,
      },
      cards,
    };
  }

  /**
   * Create Razorpay payment intent/order
   */
  async createPaymentIntent(dto: CreatePaymentIntentDto, userId?: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: dto.orderId },
    });

    if (!order) throw new NotFoundException(`Order '${dto.orderId}' not found`);

    if (order.paymentStatus === 'PAID') {
      throw new BadRequestException('Order has already been paid in full');
    }

    const { keyId, keySecret } = this.assertRazorpayActive();
    const amountInPaise = Math.round(Number(order.totalAmount) * 100);
    if (!Number.isInteger(amountInPaise) || amountInPaise <= 0) {
      throw new BadRequestException('Order payable amount must be greater than zero');
    }

    const client = new Razorpay({ key_id: keyId, key_secret: keySecret });
    let rzpOrder: { id: string };
    try {
      rzpOrder = await client.orders.create({
        amount: amountInPaise,
        currency: 'INR',
        receipt: order.orderNumber.slice(0, 40),
        notes: {
          orderId: order.id,
          orderNumber: order.orderNumber,
        },
      });
    } catch (err: any) {
      this.logger.error(`Razorpay order creation failed for ${order.orderNumber}: ${err?.message || err}`);
      throw new BadRequestException('Failed to initialize Razorpay payment session.');
    }

    const razorpayOrderId = rzpOrder.id;
    const transactionId = `TXN-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const payment = await this.prisma.payment.create({
      data: {
        orderId: order.id,
        transactionId,
        razorpayOrderId,
        amount: order.totalAmount,
        currency: 'INR',
        method: dto.method || PaymentMethod.RAZORPAY,
        status: PaymentStatus.PENDING,
      },
    });

    await this.auditService.log({
      actorId: userId,
      action: 'CREATE_PAYMENT_INTENT',
      entity: 'Payment',
      entityId: payment.id,
      orderId: order.id,
      newState: { razorpayOrderId, amount: order.totalAmount },
    });

    return {
      paymentId: payment.id,
      razorpayOrderId,
      amount: amountInPaise,
      currency: 'INR',
      keyId,
    };
  }

  /**
   * Verify Razorpay Payment Signature and confirm payment atomically
   */
  async verifyPayment(dto: VerifyPaymentDto, actorId?: string) {
    const { keySecret } = this.assertRazorpayActive();

    const payment = await this.prisma.payment.findFirst({
      where: { orderId: dto.orderId, razorpayOrderId: dto.razorpayOrderId },
      include: { order: true },
    });

    if (!payment) throw new NotFoundException('Payment intent not found');

    if (payment.status === PaymentStatus.PAID) {
      return { success: true, message: 'Payment already verified and confirmed' };
    }

    const generatedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${dto.razorpayOrderId}|${dto.razorpayPaymentId}`)
      .digest('hex');

    if (!timingSafeEqualHex(generatedSignature, dto.razorpaySignature)) {
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.FAILED,
          failureReason: 'Signature verification mismatch',
        },
      });
      throw new BadRequestException('Invalid Razorpay signature verification failed');
    }

    return this.captureVerifiedPayment(payment, dto.razorpayPaymentId, dto.razorpaySignature, actorId);
  }

  private async captureVerifiedPayment(
    payment: any,
    razorpayPaymentId: string,
    razorpaySignature: string,
    actorId?: string,
  ) {
    const updated = await this.prisma.$transaction(async (tx) => {
      const current = await tx.payment.findUnique({ where: { id: payment.id } });
      if (current?.status === PaymentStatus.PAID) {
        const existingOrd = await tx.order.findUnique({ where: { id: payment.orderId } });
        return { payment: current, order: existingOrd, isAutoReleasedToPacking: false, alreadyPaid: true };
      }

      const p = await tx.payment.update({
        where: { id: payment.id },
        data: {
          razorpayPaymentId,
          razorpaySignature,
          status: PaymentStatus.PAID,
          capturedAt: new Date(),
        },
      });

      const finalQcPass = await tx.qCChecklist.findFirst({
        where: { orderId: payment.orderId, type: 'FINAL_QC', outcome: 'PASS' },
      });

      let nextOrderStatus: OrderStatus = OrderStatus.PAYMENT_CONFIRMED;
      let nextCustomerStatus: CustomerVisibleStatus = CustomerVisibleStatus.PAYMENT_CONFIRMED;
      let transitionReason = `Razorpay payment captured: ID ${razorpayPaymentId}`;

      if (finalQcPass) {
        nextOrderStatus = OrderStatus.PACKING;
        nextCustomerStatus = CustomerVisibleStatus.QUALITY_CHECK_AND_PACKING;
        transitionReason = `Razorpay payment captured (100% Paid). Final QC already passed -> Automatically released directly to Packing Station.`;

        await tx.jobCard.updateMany({
          where: { orderId: payment.orderId },
          data: { status: JobCardStatus.COMPLETED, currentStation: 'PACKING' },
        });
      }

      const ord = await tx.order.update({
        where: { id: payment.orderId },
        data: {
          paymentStatus: PaymentStatus.PAID,
          paidAmount: payment.amount,
          balanceAmount: 0.0,
          status: nextOrderStatus,
          customerStatus: nextCustomerStatus,
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: ord.id,
          fromStatus: payment.order?.status || OrderStatus.ORDER_CREATED,
          toStatus: ord.status,
          changedById: actorId,
          reason: transitionReason,
        },
      });

      const existingInvoice = await tx.invoice.findFirst({ where: { orderId: ord.id } });
      if (!existingInvoice) {
        const invoiceNumber = `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
        const tax = Number(ord.taxAmount);
        await tx.invoice.create({
          data: {
            invoiceNumber,
            orderId: ord.id,
            subtotal: ord.subtotal,
            shippingAmount: ord.shippingAmount || 0,
            cgst: tax / 2,
            sgst: tax / 2,
            igst: 0,
            totalTax: ord.taxAmount,
            grandTotal: ord.totalAmount,
            pdfUrl: `/api/v1/invoices/download/${invoiceNumber}`,
          },
        });
      }

      return { payment: p, order: ord, isAutoReleasedToPacking: !!finalQcPass, alreadyPaid: false };
    });

    if (updated.alreadyPaid) {
      return { success: true, message: 'Payment already verified and confirmed', order: updated.order };
    }

    await this.auditService.log({
      actorId,
      action: updated.isAutoReleasedToPacking ? 'AUTO_RELEASED_TO_PACKING' : 'PAYMENT_VERIFIED_CAPTURED',
      entity: 'Payment',
      entityId: payment.id,
      orderId: payment.orderId,
      newState: {
        status: PaymentStatus.PAID,
        razorpayPaymentId,
        autoReleasedToPacking: updated.isAutoReleasedToPacking,
      },
    });

    this.eventEmitter.emit('payment.confirmed', {
      orderId: payment.orderId,
      transactionId: payment.transactionId,
      amount: Number(payment.amount),
    });

    if (updated.isAutoReleasedToPacking) {
      this.eventEmitter.emit('payment.cleared', {
        orderId: payment.orderId,
        amount: Number(payment.amount),
        finalQcPassed: true,
      });
      this.eventEmitter.emit('order.status.packing', {
        orderId: payment.orderId,
        fromStatus: payment.order?.status,
        toStatus: OrderStatus.PACKING,
        actorId,
      });
    }

    return { success: true, order: updated.order };
  }

  async handleRazorpayWebhook(eventPayload: unknown, signatureHeader: string, rawBody?: Buffer) {
    const secret = String(process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
    if (!secret || /placeholder|replace_with|your_/i.test(secret)) {
      throw new BadRequestException('RAZORPAY_WEBHOOK_SECRET is not configured.');
    }

    const bodyToSign =
      rawBody && rawBody.length > 0
        ? rawBody
        : Buffer.from(typeof eventPayload === 'string' ? eventPayload : JSON.stringify(eventPayload || {}), 'utf8');

    const expectedSig = crypto.createHmac('sha256', secret).update(bodyToSign).digest('hex');

    if (!timingSafeEqualHex(signatureHeader, expectedSig)) {
      throw new BadRequestException('Webhook signature mismatch');
    }

    const event = eventPayload as {
      event: string;
      payload?: {
        payment?: { entity: { id: string; order_id: string; amount: number; currency?: string } };
      };
    };

    if (event.event === 'payment.captured' && event.payload?.payment?.entity) {
      const p = event.payload.payment.entity;
      const payment = await this.prisma.payment.findFirst({
        where: { razorpayOrderId: p.order_id },
        include: { order: true },
      });

      if (payment) {
        if (payment.status === PaymentStatus.PAID) {
          return { status: 'ok', duplicate: true };
        }
        const expectedPaise = Math.round(Number(payment.amount) * 100);
        if (Number(p.amount) !== expectedPaise || (p.currency && p.currency !== payment.currency)) {
          throw new BadRequestException('Webhook payment amount or currency mismatch.');
        }
        await this.captureVerifiedPayment(payment, p.id, signatureHeader);
      }
    }

    return { status: 'ok' };
  }

  async recordManualPayment(dto: ManualPaymentDto, accountsUserId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: dto.orderId },
      include: { payments: true, qcChecklists: true, jobCards: true },
    });
    if (!order) throw new NotFoundException(`Order '${dto.orderId}' not found`);

    if (dto.amount <= 0) {
      throw new BadRequestException('Payment amount must be greater than zero');
    }

    const currentBalance = Number(order.balanceAmount);
    if (dto.amount > currentBalance) {
      throw new BadRequestException(
        `Payment amount (₹${dto.amount}) cannot exceed outstanding balance of ₹${currentBalance}`,
      );
    }

    const transactionId = `OFFLINE-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const result = await this.prisma.$transaction(async (tx) => {
      const p = await tx.payment.create({
        data: {
          orderId: order.id,
          transactionId,
          method: dto.method,
          status: PaymentStatus.PAID,
          amount: dto.amount,
          capturedAt: new Date(),
        },
      });

      const newPaid = Number(order.paidAmount) + dto.amount;
      const newBalance = Math.max(0, Number(order.totalAmount) - newPaid);
      const isFull = newBalance === 0;

      // Check if Final QC has already passed for this order
      const finalQcPass = await tx.qCChecklist.findFirst({
        where: { orderId: order.id, type: 'FINAL_QC', outcome: 'PASS' },
      });

      let nextOrderStatus: OrderStatus = order.status;
      let nextCustomerStatus: CustomerVisibleStatus = order.customerStatus;
      let transitionReason = `Manual payment recorded: ₹${dto.amount} via ${dto.method}. Ref: ${dto.referenceNumber}`;

      if (isFull) {
        if (
          order.status === OrderStatus.READY_FOR_DISPATCH ||
          order.status === OrderStatus.OUT_FOR_DELIVERY ||
          order.status === OrderStatus.DELIVERED
        ) {
          // Already in post-production storage or dispatch: preserve status
          nextOrderStatus = order.status;
          nextCustomerStatus = order.customerStatus;
        } else if (finalQcPass) {
          // BOTH GATES SATISFIED: Final QC Passed + Payment 100% Cleared -> AUTOMATIC TRANSITION TO PACKING
          nextOrderStatus = OrderStatus.PACKING;
          nextCustomerStatus = CustomerVisibleStatus.QUALITY_CHECK_AND_PACKING;
          transitionReason = `Payment 100% Cleared (₹${dto.amount} settled). Final QC already passed -> Automatically released directly to Packing Station.`;

          // Update job cards to PACKING station
          await tx.jobCard.updateMany({
            where: { orderId: order.id },
            data: { status: JobCardStatus.COMPLETED, currentStation: 'PACKING' },
          });
        } else if (order.status === OrderStatus.ORDER_CREATED || order.status === OrderStatus.PAYMENT_PENDING) {
          nextOrderStatus = OrderStatus.PAYMENT_CONFIRMED;
          nextCustomerStatus = CustomerVisibleStatus.PAYMENT_CONFIRMED;
        }
      }

      const ord = await tx.order.update({
        where: { id: order.id },
        data: {
          paidAmount: newPaid,
          balanceAmount: newBalance,
          paymentStatus: isFull ? PaymentStatus.PAID : PaymentStatus.PARTIALLY_PAID,
          status: nextOrderStatus,
          customerStatus: nextCustomerStatus,
        },
      });

      // If full payment, ensure invoice is created
      const existingInvoice = await tx.invoice.findFirst({ where: { orderId: order.id } });
      if (!existingInvoice) {
        const invoiceNumber = `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
        const tax = Number(ord.taxAmount);
        await tx.invoice.create({
          data: {
            invoiceNumber,
            orderId: ord.id,
            subtotal: ord.subtotal,
            shippingAmount: ord.shippingAmount || 0,
            cgst: tax / 2,
            sgst: tax / 2,
            igst: 0,
            totalTax: ord.taxAmount,
            grandTotal: ord.totalAmount,
            pdfUrl: `/api/v1/invoices/download/${invoiceNumber}`,
          },
        });
      }

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: ord.status,
          changedById: accountsUserId,
          reason: transitionReason,
          notes: dto.notes,
        },
      });

      return { payment: p, order: ord, isAutoReleasedToPacking: isFull && !!finalQcPass };
    });

    await this.auditService.log({
      actorId: accountsUserId,
      action: result.isAutoReleasedToPacking ? 'AUTO_RELEASED_TO_PACKING' : 'RECORD_MANUAL_PAYMENT',
      entity: 'Payment',
      entityId: result.payment.id,
      orderId: order.id,
      newState: {
        amount: dto.amount,
        method: dto.method,
        ref: dto.referenceNumber,
        newStatus: result.order.status,
        autoReleasedToPacking: result.isAutoReleasedToPacking,
      },
      reason: dto.notes,
    });

    if (result.isAutoReleasedToPacking) {
      this.eventEmitter.emit('payment.cleared', {
        orderId: order.id,
        amount: dto.amount,
        finalQcPassed: true,
      });
      this.eventEmitter.emit('order.status.packing', {
        orderId: order.id,
        fromStatus: order.status,
        toStatus: OrderStatus.PACKING,
        actorId: accountsUserId,
      });
    }

    return result;
  }
}
