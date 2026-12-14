import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DeveloperCryptoService } from '../security/developer-crypto.service';
import { AuthenticatedDeveloperContext } from '../security/developer-decorators';
import {
  DeveloperOtpRequestDto,
  DeveloperOtpVerifyDto,
  DeveloperOrderListQueryDto,
} from '../dto/developer-api.dto';
import { CUSTOMER_STATUS_LABELS, CustomerVisibleStatus } from '../../../common/types/workflow';

export interface OtpDeliveryPayload {
  destination: string;
  channel: 'SMS' | 'WHATSAPP';
  otp: string;
  expiresInSeconds: number;
}

export interface OtpDeliveryProvider {
  readonly name: string;
  isConfigured(): boolean;
  sendOtp(payload: OtpDeliveryPayload): Promise<void>;
}

@Injectable()
export class DeveloperOrdersService {
  private readonly logger = new Logger(DeveloperOrdersService.name);
  private customOtpProvider: OtpDeliveryProvider | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly cryptoService: DeveloperCryptoService,
  ) {}

  /**
   * Allows registering a verified SMS/WhatsApp provider (or isolated test provider in automated tests).
   */
  setOtpProvider(provider: OtpDeliveryProvider | null) {
    this.customOtpProvider = provider;
  }

  private getActiveOtpProvider(): OtpDeliveryProvider | null {
    if (this.customOtpProvider && this.customOtpProvider.isConfigured()) {
      return this.customOtpProvider;
    }
    // Check environment-configured provider (none by default until approved SMS/WhatsApp provider is configured)
    const providerName = (process.env.OTP_DELIVERY_PROVIDER || 'none').trim().toLowerCase();
    if (!providerName || providerName === 'none') {
      return null;
    }
    return null;
  }

  private normalizeIdentifier(raw: string): string {
    const trimmed = raw.trim();
    if (trimmed.includes('@')) {
      return trimmed.toLowerCase();
    }
    return trimmed.replace(/[\s()-]+/g, '');
  }

  async requestOtp(dto: DeveloperOtpRequestDto, devCtx: AuthenticatedDeveloperContext) {
    const settings = await this.prisma.developerPlatformSetting
      .findUnique({ where: { id: 'default' } })
      .catch(() => null);

    const provider = this.getActiveOtpProvider();
    if (!provider || (settings && settings.otpEnabled === false && !this.customOtpProvider)) {
      throw new ServiceUnavailableException({
        code: 'OTP_PROVIDER_NOT_CONFIGURED',
        message:
          'Customer OTP verification is currently disabled because no approved SMS or WhatsApp OTP delivery provider is configured.',
        dependency: 'OTP_DELIVERY_PROVIDER',
      });
    }

    const normalized = this.normalizeIdentifier(dto.identifier);
    const identifierHash = this.cryptoService.hashIdentifier(normalized);
    const channel = dto.channel || 'SMS';

    // Resend rate limit: max 3 OTP requests per identifier per 10 minutes
    const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000);
    const recentCount = await this.prisma.customerVerificationChallenge.count({
      where: {
        applicationId: devCtx.applicationId,
        identifierHash,
        createdAt: { gte: tenMinAgo },
      },
    });
    if (recentCount >= 3) {
      throw new HttpException(
        {
          code: 'OTP_RESEND_LIMIT_EXCEEDED',
          message: 'Too many verification requests. Please wait before requesting another OTP.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // Lookup customer (do NOT reveal whether customer exists -> enumeration resistant)
    const phoneDigits = normalized.replace(/^\+?91/, '').replace(/\D/g, '');
    const customer = await this.prisma.customer.findFirst({
      where: normalized.includes('@')
        ? { email: { equals: normalized, mode: 'insensitive' } }
        : {
            OR: [
              { phone: normalized },
              { phone: `+91${phoneDigits}` },
              { phone: phoneDigits },
            ],
          },
      select: { id: true, phone: true, email: true },
    });

    const expirySec = settings?.otpExpirySeconds || 300;
    const maxAttempts = settings?.otpMaxAttempts || 5;
    const expiresAt = new Date(Date.now() + expirySec * 1000);
    const { otp, salt, hash } = this.cryptoService.generateOtp();

    const challenge = await this.prisma.customerVerificationChallenge.create({
      data: {
        applicationId: devCtx.applicationId,
        identifierHash,
        customerId: customer?.id || null,
        channel,
        otpHash: hash,
        otpSalt: salt,
        maxAttempts,
        expiresAt,
      },
    });

    // Only dispatch OTP if a real customer matched; never log OTP value
    if (customer) {
      await provider.sendOtp({
        destination: customer.phone || normalized,
        channel,
        otp,
        expiresInSeconds: expirySec,
      });
      this.logger.log(
        `OTP challenge ${challenge.id} dispatched via ${provider.name} (${channel}) for app ${devCtx.applicationId}`,
      );
    }

    // Enumeration-resistant response: identical shape whether customer matched or not
    return {
      challengeId: challenge.id,
      channel,
      expiresInSeconds: expirySec,
      message: 'If an account matches the provided contact details, a verification code has been sent.',
    };
  }

  async verifyOtp(dto: DeveloperOtpVerifyDto, devCtx: AuthenticatedDeveloperContext) {
    const challenge = await this.prisma.customerVerificationChallenge.findUnique({
      where: { id: dto.challengeId },
    });

    if (
      !challenge ||
      challenge.applicationId !== devCtx.applicationId ||
      challenge.consumedAt ||
      challenge.expiresAt.getTime() <= Date.now()
    ) {
      throw new UnauthorizedException({
        code: 'INVALID_OR_EXPIRED_CHALLENGE',
        message: 'Verification challenge is invalid or has expired.',
      });
    }

    if (challenge.attempts >= challenge.maxAttempts) {
      throw new ForbiddenException({
        code: 'OTP_MAX_ATTEMPTS_EXCEEDED',
        message: 'Maximum OTP verification attempts exceeded. Please request a new code.',
      });
    }

    const isMatch =
      Boolean(challenge.customerId) &&
      this.cryptoService.verifyOtpHash(dto.otp, challenge.otpSalt, challenge.otpHash);

    if (!isMatch) {
      await this.prisma.customerVerificationChallenge.update({
        where: { id: challenge.id },
        data: { attempts: { increment: 1 } },
      });
      throw new UnauthorizedException({
        code: 'INVALID_OTP',
        message: 'Invalid verification code.',
      });
    }

    // Consume challenge and issue short-lived (15 min) app-bound customer read session
    const sessionTtlSec = 15 * 60;
    const expiresAt = new Date(Date.now() + sessionTtlSec * 1000);
    const { token, tokenHash } = this.cryptoService.generateOpaqueToken('pbc_');

    await this.prisma.$transaction([
      this.prisma.customerVerificationChallenge.update({
        where: { id: challenge.id },
        data: { consumedAt: new Date() },
      }),
      this.prisma.customerReadSession.create({
        data: {
          applicationId: devCtx.applicationId,
          customerId: challenge.customerId!,
          tokenHash,
          scopes: ['orders:read'],
          expiresAt,
        },
      }),
    ]);

    return {
      customerReadToken: token,
      tokenType: 'X-Customer-Token',
      scopes: ['orders:read'],
      expiresAt: expiresAt.toISOString(),
      expiresInSeconds: sessionTtlSec,
    };
  }

  /**
   * Validates the short-lived X-Customer-Token bound to this specific DeveloperApplication.
   */
  async resolveVerifiedCustomerSession(
    customerTokenHeader: string | undefined,
    devCtx: AuthenticatedDeveloperContext,
  ): Promise<{ customerId: string; sessionId: string }> {
    const rawToken = (customerTokenHeader || '').trim();
    if (!rawToken) {
      throw new UnauthorizedException({
        code: 'CUSTOMER_VERIFICATION_REQUIRED',
        message:
          'A verified customer session token (X-Customer-Token) is required to access customer orders. API credentials alone never grant access to customer orders.',
      });
    }

    const tokenHash = this.cryptoService.hashOpaqueToken(rawToken);
    const session = await this.prisma.customerReadSession.findUnique({
      where: { tokenHash },
    });

    if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException({
        code: 'CUSTOMER_TOKEN_EXPIRED',
        message: 'Customer verification session is invalid or has expired.',
      });
    }

    if (session.applicationId !== devCtx.applicationId) {
      throw new ForbiddenException({
        code: 'CUSTOMER_TOKEN_APPLICATION_MISMATCH',
        message: 'Customer session token is not bound to this application.',
      });
    }

    return { customerId: session.customerId, sessionId: session.id };
  }

  private toCustomerSafeOrder(order: any) {
    const customerStatus = (order.customerStatus || 'ORDER_CREATED') as CustomerVisibleStatus;
    const latestArtwork = order.items?.[0]?.artworkVersions?.[0] || null;
    const shipment = order.packages?.find((p: any) => p.shipment)?.shipment || null;

    return {
      orderNumber: order.orderNumber,
      placedAt: order.createdAt ? new Date(order.createdAt).toISOString() : null,
      customerStatus,
      customerStatusLabel: CUSTOMER_STATUS_LABELS[customerStatus] || customerStatus,
      productionStatus: order.status,
      deliveryMethod: order.deliveryMethod,
      payment: {
        status: order.paymentStatus,
        totalAmount: Number(order.totalAmount || 0),
        paidAmount: Number(order.paidAmount || 0),
        balanceAmount: Number(order.balanceAmount || 0),
        currency: 'INR',
      },
      itemsSummary: (order.items || []).map((it: any) => ({
        productName: it.productName,
        sku: it.sku,
        quantity: it.quantity,
        totalPrice: Number(it.totalPrice || 0),
        artworkApprovalStatus: it.artworkVersions?.[0]?.status || 'NOT_REQUIRED',
      })),
      artworkApprovalStatus: latestArtwork?.status || 'NOT_UPLOADED',
      shipment: shipment
        ? {
            status: shipment.status,
            courierName: shipment.courierName || null,
            awbNumber: shipment.awbNumber || null,
            trackingUrl: shipment.trackingUrl || null,
            dispatchedAt: shipment.dispatchedAt ? new Date(shipment.dispatchedAt).toISOString() : null,
            deliveredAt: shipment.deliveredAt ? new Date(shipment.deliveredAt).toISOString() : null,
          }
        : null,
      estimatedReadyDate: order.dueAt ? new Date(order.dueAt).toISOString() : null,
    };
  }

  async listVerifiedOrders(
    customerToken: string | undefined,
    query: DeveloperOrderListQueryDto,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    const { customerId } = await this.resolveVerifiedCustomerSession(customerToken, devCtx);
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where: { customerId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          items: {
            include: {
              artworkVersions: {
                orderBy: { versionNumber: 'desc' },
                take: 1,
                select: { status: true, versionNumber: true },
              },
            },
          },
          packages: {
            include: {
              shipment: true,
            },
          },
        },
      }),
      this.prisma.order.count({ where: { customerId } }),
    ]);

    return {
      data: orders.map((o) => this.toCustomerSafeOrder(o)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getVerifiedOrderByNumber(
    orderNumber: string,
    customerToken: string | undefined,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    const { customerId } = await this.resolveVerifiedCustomerSession(customerToken, devCtx);

    const order = await this.prisma.order.findFirst({
      where: {
        OR: [{ orderNumber }, { id: orderNumber }],
      },
      include: {
        items: {
          include: {
            artworkVersions: {
              orderBy: { versionNumber: 'desc' },
              take: 1,
              select: { status: true, versionNumber: true },
            },
          },
        },
        packages: {
          include: {
            shipment: true,
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundException({
        code: 'ORDER_NOT_FOUND',
        message: `Order '${orderNumber}' not found.`,
      });
    }

    if (order.customerId !== customerId) {
      throw new ForbiddenException({
        code: 'ORDER_OWNERSHIP_DENIED',
        message: 'You are not authorized to access this order.',
      });
    }

    return this.toCustomerSafeOrder(order);
  }
}
