import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthService } from '../../auth/auth.service';
import { AuditService } from '../../audit/audit.service';
import { DeveloperCryptoService } from '../security/developer-crypto.service';
import { DeveloperOrdersService } from './developer-orders.service';
import { AuthenticatedDeveloperContext } from '../security/developer-decorators';
import {
  DeveloperRegisterCustomerDto,
  DeveloperCustomerLoginDto,
  DeveloperUpdateCustomerProfileDto,
  DeveloperCreateAddressDto,
  DeveloperUpdateAddressDto,
} from '../dto/developer-v11.dto';
import { UserRole } from '../../../common/types/roles';

@Injectable()
export class DeveloperCustomerService {
  private static readonly CUSTOMER_SESSION_TTL_SECONDS = 30 * 60; // 30 min short-lived customer session

  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
    private readonly auditService: AuditService,
    private readonly cryptoService: DeveloperCryptoService,
    private readonly developerOrdersService: DeveloperOrdersService,
  ) {}

  private async issueCustomerSession(applicationId: string, customerId: string) {
    const expiresAt = new Date(Date.now() + DeveloperCustomerService.CUSTOMER_SESSION_TTL_SECONDS * 1000);
    const { token, tokenHash } = this.cryptoService.generateOpaqueToken('pbc_');

    await this.prisma.customerReadSession.create({
      data: {
        applicationId,
        customerId,
        tokenHash,
        scopes: ['customer:self'],
        expiresAt,
      },
    });

    return {
      customerToken: token,
      tokenType: 'X-Customer-Token',
      expiresAt: expiresAt.toISOString(),
      expiresInSeconds: DeveloperCustomerService.CUSTOMER_SESSION_TTL_SECONDS,
    };
  }

  private sanitizeCustomer(customer: any) {
    return {
      id: customer.id,
      fullName: customer.fullName,
      email: customer.email,
      phone: customer.phone,
      companyName: customer.companyName || null,
      gstin: customer.gstin || null,
      createdAt: customer.createdAt ? new Date(customer.createdAt).toISOString() : null,
      updatedAt: customer.updatedAt ? new Date(customer.updatedAt).toISOString() : null,
    };
  }

  private sanitizeAddress(addr: any) {
    return {
      id: addr.id,
      type: addr.type,
      contactName: addr.contactName,
      phone: addr.phone,
      street: addr.street,
      landmark: addr.landmark || null,
      city: addr.city,
      state: addr.state,
      postalCode: addr.postalCode,
      country: addr.country || 'India',
      isDefault: Boolean(addr.isDefault),
      createdAt: addr.createdAt ? new Date(addr.createdAt).toISOString() : null,
      updatedAt: addr.updatedAt ? new Date(addr.updatedAt).toISOString() : null,
    };
  }

  async registerCustomer(dto: DeveloperRegisterCustomerDto, devCtx: AuthenticatedDeveloperContext) {
    const registered = await this.authService.register({
      email: dto.email.trim().toLowerCase(),
      password: dto.password,
      fullName: dto.fullName.trim(),
      phone: dto.phone.trim(),
      role: UserRole.CUSTOMER,
    });

    const customerId = registered.user.customerId;
    if (!customerId) {
      throw new BadRequestException('Failed to initialize customer profile.');
    }

    const customer = await this.prisma.customer.update({
      where: { id: customerId },
      data: {
        ...(dto.companyName ? { companyName: dto.companyName.trim() } : {}),
        ...(dto.gstin ? { gstin: dto.gstin.trim().toUpperCase() } : {}),
      },
    });

    const session = await this.issueCustomerSession(devCtx.applicationId, customer.id);

    await this.auditService.log({
      action: 'DEVELOPER_REGISTER_CUSTOMER',
      entity: 'Customer',
      entityId: customer.id,
      newState: { applicationId: devCtx.applicationId, requestId: devCtx.requestId },
    });

    return {
      customer: this.sanitizeCustomer(customer),
      session,
    };
  }

  async loginCustomer(dto: DeveloperCustomerLoginDto, devCtx: AuthenticatedDeveloperContext) {
    const loginRes = await this.authService.login({
      identifier: dto.identifier.trim(),
      password: dto.password,
    });

    if (loginRes.user.role !== UserRole.CUSTOMER) {
      throw new ForbiddenException({
        code: 'CUSTOMER_ACCOUNT_REQUIRED',
        message: 'Staff accounts cannot authenticate through the customer developer session endpoint.',
      });
    }

    let customerId = loginRes.user.customerId;
    if (!customerId) {
      const cust = await this.prisma.customer.findFirst({
        where: { OR: [{ userId: loginRes.user.id }, { email: loginRes.user.email.toLowerCase() }] },
      });
      if (!cust) {
        throw new UnauthorizedException('Customer profile not found.');
      }
      customerId = cust.id;
    }

    const customer = await this.prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) {
      throw new UnauthorizedException('Customer profile not found.');
    }

    const session = await this.issueCustomerSession(devCtx.applicationId, customer.id);
    return {
      customer: this.sanitizeCustomer(customer),
      session,
    };
  }

  async logoutCustomer(customerToken: string | undefined, devCtx: AuthenticatedDeveloperContext) {
    const { sessionId } = await this.developerOrdersService.resolveVerifiedCustomerSession(customerToken, devCtx);
    await this.prisma.customerReadSession.update({
      where: { id: sessionId },
      data: { revokedAt: new Date() },
    });
    return { success: true, message: 'Customer session revoked.' };
  }

  async getProfile(customerToken: string | undefined, devCtx: AuthenticatedDeveloperContext) {
    const { customerId } = await this.developerOrdersService.resolveVerifiedCustomerSession(customerToken, devCtx);
    const customer = await this.prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) throw new NotFoundException('Customer profile not found.');
    return this.sanitizeCustomer(customer);
  }

  async updateProfile(
    customerToken: string | undefined,
    dto: DeveloperUpdateCustomerProfileDto,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    const { customerId } = await this.developerOrdersService.resolveVerifiedCustomerSession(customerToken, devCtx);
    const updated = await this.prisma.customer.update({
      where: { id: customerId },
      data: {
        ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
        ...(dto.companyName !== undefined ? { companyName: dto.companyName?.trim() || null } : {}),
        ...(dto.gstin !== undefined ? { gstin: dto.gstin?.trim().toUpperCase() || null } : {}),
      },
    });
    return this.sanitizeCustomer(updated);
  }

  async listAddresses(customerToken: string | undefined, devCtx: AuthenticatedDeveloperContext) {
    const { customerId } = await this.developerOrdersService.resolveVerifiedCustomerSession(customerToken, devCtx);
    const addresses = await this.prisma.address.findMany({
      where: { customerId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
    return {
      data: addresses.map((a) => this.sanitizeAddress(a)),
      total: addresses.length,
    };
  }

  async createAddress(
    customerToken: string | undefined,
    dto: DeveloperCreateAddressDto,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    const { customerId } = await this.developerOrdersService.resolveVerifiedCustomerSession(customerToken, devCtx);
    const addrType = dto.type || 'SHIPPING';

    const created = await this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.address.updateMany({
          where: { customerId, type: addrType },
          data: { isDefault: false },
        });
      }
      return tx.address.create({
        data: {
          customerId,
          type: addrType,
          contactName: dto.contactName.trim(),
          phone: dto.phone.trim(),
          street: dto.street.trim(),
          landmark: dto.landmark?.trim() || null,
          city: dto.city.trim(),
          state: dto.state.trim(),
          postalCode: dto.postalCode.trim(),
          country: dto.country?.trim() || 'India',
          isDefault: Boolean(dto.isDefault),
        },
      });
    });

    return this.sanitizeAddress(created);
  }

  async updateAddress(
    addressId: string,
    customerToken: string | undefined,
    dto: DeveloperUpdateAddressDto,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    const { customerId } = await this.developerOrdersService.resolveVerifiedCustomerSession(customerToken, devCtx);
    const existing = await this.prisma.address.findUnique({ where: { id: addressId } });
    if (!existing) throw new NotFoundException(`Address '${addressId}' not found.`);
    if (existing.customerId !== customerId) {
      throw new ForbiddenException({
        code: 'ADDRESS_OWNERSHIP_DENIED',
        message: 'You are not authorized to modify this address.',
      });
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.address.updateMany({
          where: { customerId, type: dto.type || existing.type },
          data: { isDefault: false },
        });
      }
      return tx.address.update({
        where: { id: addressId },
        data: {
          ...(dto.type !== undefined ? { type: dto.type } : {}),
          ...(dto.contactName !== undefined ? { contactName: dto.contactName.trim() } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
          ...(dto.street !== undefined ? { street: dto.street.trim() } : {}),
          ...(dto.landmark !== undefined ? { landmark: dto.landmark?.trim() || null } : {}),
          ...(dto.city !== undefined ? { city: dto.city.trim() } : {}),
          ...(dto.state !== undefined ? { state: dto.state.trim() } : {}),
          ...(dto.postalCode !== undefined ? { postalCode: dto.postalCode.trim() } : {}),
          ...(dto.isDefault !== undefined ? { isDefault: dto.isDefault } : {}),
        },
      });
    });

    return this.sanitizeAddress(updated);
  }
}
