import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtPayload, UserRole } from '../../common/types/roles';

@Injectable()
export class InvoicesService {
  constructor(private readonly prisma: PrismaService) {}

  private async verifyCustomerOwnership(
    order: { customerId: string; customer?: { userId?: string | null; email?: string | null } | null },
    user?: JwtPayload,
  ) {
    if (!user) {
      throw new ForbiddenException('Authentication is required to access tax invoices.');
    }
    if (user.role !== UserRole.CUSTOMER) {
      return;
    }

    let customerId = user.customerId;
    if (!customerId && user.sub) {
      const dbUser = await this.prisma.user.findUnique({
        where: { id: user.sub },
        include: { customerProfile: { select: { id: true } } },
      });
      customerId = dbUser?.customerProfile?.id || undefined;
    }

    const owns =
      (customerId && order.customerId === customerId) ||
      (order.customer?.userId && order.customer.userId === user.sub) ||
      (order.customer?.email && user.email && order.customer.email.toLowerCase() === user.email.toLowerCase());

    if (!owns) {
      throw new ForbiddenException('You are not authorized to access invoices for this order.');
    }
  }

  async getInvoiceByNumber(invoiceNumber: string, user?: JwtPayload) {
    if (!user) {
      throw new ForbiddenException('Authentication is required to access tax invoices.');
    }

    let invoice = await this.prisma.invoice.findUnique({
      where: { invoiceNumber },
      include: {
        order: {
          include: {
            customer: true,
            shippingAddress: true,
            billingAddress: true,
            items: true,
          },
        },
      },
    });

    if (!invoice) {
      invoice = await this.prisma.invoice.findFirst({
        where: {
          OR: [
            { invoiceNumber: `INV-${invoiceNumber}` },
            { order: { orderNumber: invoiceNumber } },
          ],
        },
        include: {
          order: {
            include: {
              customer: true,
              shippingAddress: true,
              billingAddress: true,
              items: true,
            },
          },
        },
      });
    }

    if (!invoice) throw new NotFoundException(`Invoice '${invoiceNumber}' not found`);
    if (invoice.order) {
      await this.verifyCustomerOwnership(invoice.order, user);
    }

    return invoice;
  }

  async getInvoicesForOrder(orderId: string, user?: JwtPayload) {
    if (!user) {
      throw new ForbiddenException('Authentication is required to access tax invoices.');
    }

    const order = await this.prisma.order.findFirst({
      where: { OR: [{ id: orderId }, { orderNumber: orderId }] },
      include: { customer: true },
    });
    if (!order) throw new NotFoundException(`Order '${orderId}' not found`);

    await this.verifyCustomerOwnership(order, user);

    return this.prisma.invoice.findMany({
      where: { orderId: order.id },
      orderBy: { issuedAt: 'desc' },
    });
  }
}
