import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class ShippingPartnerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private validateTrackingTemplate(template?: string | null) {
    if (!template) return;
    const trimmed = template.trim();
    if (!trimmed) return;
    if (!trimmed.startsWith('https://') && !trimmed.startsWith('http://')) {
      throw new BadRequestException(
        'Tracking URL template must start with http:// or https://',
      );
    }
  }

  private async validateZoneIds(zoneIds?: string[]) {
    if (!Array.isArray(zoneIds) || zoneIds.length === 0) return [];
    const uniqueIds = Array.from(new Set(zoneIds.filter(Boolean)));
    const found = await this.prisma.shippingZone.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true },
    });
    if (found.length !== uniqueIds.length) {
      throw new BadRequestException(
        'One or more selected Delivery Zones do not exist.',
      );
    }
    return uniqueIds;
  }

  private validateServiceConstraints(dto: any) {
    if (
      dto.minWeightGrams !== undefined &&
      dto.minWeightGrams !== null &&
      dto.minWeightGrams < 0
    ) {
      throw new BadRequestException('Minimum weight cannot be negative.');
    }
    if (
      dto.maxWeightGrams !== undefined &&
      dto.maxWeightGrams !== null &&
      dto.maxWeightGrams < 0
    ) {
      throw new BadRequestException('Maximum weight cannot be negative.');
    }
    if (
      dto.minWeightGrams !== undefined &&
      dto.minWeightGrams !== null &&
      dto.maxWeightGrams !== undefined &&
      dto.maxWeightGrams !== null &&
      Number(dto.minWeightGrams) > Number(dto.maxWeightGrams)
    ) {
      throw new BadRequestException(
        'Minimum weight cannot exceed maximum weight.',
      );
    }
    for (const dim of ['maxLengthMm', 'maxWidthMm', 'maxHeightMm']) {
      if (dto[dim] !== undefined && dto[dim] !== null && Number(dto[dim]) <= 0) {
        throw new BadRequestException(`${dim} must be greater than 0.`);
      }
    }
    if (
      dto.estimatedMinDays !== undefined &&
      dto.estimatedMinDays !== null &&
      Number(dto.estimatedMinDays) < 0
    ) {
      throw new BadRequestException('Estimated minimum days cannot be negative.');
    }
    if (
      dto.estimatedMaxDays !== undefined &&
      dto.estimatedMaxDays !== null &&
      Number(dto.estimatedMaxDays) < 0
    ) {
      throw new BadRequestException('Estimated maximum days cannot be negative.');
    }
    if (
      dto.estimatedMinDays !== undefined &&
      dto.estimatedMinDays !== null &&
      dto.estimatedMaxDays !== undefined &&
      dto.estimatedMaxDays !== null &&
      Number(dto.estimatedMinDays) > Number(dto.estimatedMaxDays)
    ) {
      throw new BadRequestException(
        'Estimated minimum days cannot exceed estimated maximum days.',
      );
    }
  }

  async listPartners(includeArchived = false) {
    return (this.prisma as any).shippingPartner.findMany({
      where: includeArchived ? undefined : { isArchived: false },
      include: {
        services: {
          where: includeArchived ? undefined : { isArchived: false },
          include: {
            rateCards: {
              select: { id: true, name: true, zoneId: true, isActive: true },
            },
          },
          orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
        },
      },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
    });
  }

  async getPartnerById(id: string) {
    const partner = await (this.prisma as any).shippingPartner.findUnique({
      where: { id },
      include: {
        services: {
          where: { isArchived: false },
          include: {
            rateCards: {
              select: { id: true, name: true, zoneId: true, isActive: true },
            },
          },
          orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
        },
      },
    });
    if (!partner) {
      throw new NotFoundException(`Shipping partner '${id}' not found`);
    }
    return partner;
  }

  async createPartner(dto: any, actorId?: string) {
    const name = String(dto?.name || '').trim();
    if (!name) {
      throw new BadRequestException('Shipping partner name is required.');
    }
    const code = dto?.code ? String(dto.code).trim().toUpperCase() : null;
    if (code) {
      const existing = await (this.prisma as any).shippingPartner.findUnique({
        where: { code },
      });
      if (existing) {
        throw new ConflictException(`Partner code '${code}' already exists.`);
      }
    }
    this.validateTrackingTemplate(dto?.trackingUrlTemplate);

    const created = await (this.prisma as any).shippingPartner.create({
      data: {
        name,
        code,
        logoUrl: dto?.logoUrl || null,
        websiteUrl: dto?.websiteUrl || null,
        trackingUrlTemplate: dto?.trackingUrlTemplate?.trim() || null,
        contactName: dto?.contactName || null,
        contactPhone: dto?.contactPhone || null,
        contactEmail: dto?.contactEmail || null,
        displayOrder: Number(dto?.displayOrder) || 0,
        notes: dto?.notes || null,
        isActive: dto?.isActive ?? true,
        isArchived: false,
      },
      include: { services: true },
    });

    await this.auditService.log({
      actorId,
      action: 'SHIPPING_PARTNER_CREATED',
      entity: 'ShippingPartner',
      entityId: created.id,
      newState: created,
    });

    return created;
  }

  async updatePartner(id: string, dto: any, actorId?: string) {
    const existing = await this.getPartnerById(id);
    if (dto?.code !== undefined && dto.code !== null) {
      const nextCode = String(dto.code).trim().toUpperCase() || null;
      if (nextCode && nextCode !== existing.code) {
        const dup = await (this.prisma as any).shippingPartner.findUnique({
          where: { code: nextCode },
        });
        if (dup) {
          throw new ConflictException(`Partner code '${nextCode}' already exists.`);
        }
      }
    }
    if (dto?.trackingUrlTemplate !== undefined) {
      this.validateTrackingTemplate(dto.trackingUrlTemplate);
    }

    const updated = await (this.prisma as any).shippingPartner.update({
      where: { id },
      data: {
        ...(dto?.name !== undefined && { name: String(dto.name).trim() }),
        ...(dto?.code !== undefined && {
          code: dto.code ? String(dto.code).trim().toUpperCase() : null,
        }),
        ...(dto?.logoUrl !== undefined && { logoUrl: dto.logoUrl || null }),
        ...(dto?.websiteUrl !== undefined && { websiteUrl: dto.websiteUrl || null }),
        ...(dto?.trackingUrlTemplate !== undefined && {
          trackingUrlTemplate: dto.trackingUrlTemplate?.trim() || null,
        }),
        ...(dto?.contactName !== undefined && { contactName: dto.contactName || null }),
        ...(dto?.contactPhone !== undefined && { contactPhone: dto.contactPhone || null }),
        ...(dto?.contactEmail !== undefined && { contactEmail: dto.contactEmail || null }),
        ...(dto?.displayOrder !== undefined && {
          displayOrder: Number(dto.displayOrder) || 0,
        }),
        ...(dto?.notes !== undefined && { notes: dto.notes || null }),
        ...(dto?.isActive !== undefined && { isActive: Boolean(dto.isActive) }),
      },
      include: { services: { where: { isArchived: false } } },
    });

    await this.auditService.log({
      actorId,
      action: 'SHIPPING_PARTNER_UPDATED',
      entity: 'ShippingPartner',
      entityId: id,
      previousState: existing,
      newState: updated,
    });

    return updated;
  }

  async deleteOrArchivePartner(id: string, actorId?: string) {
    const existing = await this.getPartnerById(id);
    const [servicesCount, ordersCount] = await Promise.all([
      (this.prisma as any).shippingService.count({ where: { partnerId: id } }),
      this.prisma.order.count({ where: { shippingPartnerId: id } as any }),
    ]);

    if (servicesCount > 0 || ordersCount > 0) {
      const archived = await (this.prisma as any).shippingPartner.update({
        where: { id },
        data: { isArchived: true, isActive: false },
      });
      await this.auditService.log({
        actorId,
        action: 'SHIPPING_PARTNER_ARCHIVED',
        entity: 'ShippingPartner',
        entityId: id,
        previousState: existing,
        newState: archived,
        reason: 'Archived safely because partner has services or historical orders.',
      });
      return { archived: true, partner: archived };
    }

    await (this.prisma as any).shippingPartner.delete({ where: { id } });
    await this.auditService.log({
      actorId,
      action: 'SHIPPING_PARTNER_DELETED',
      entity: 'ShippingPartner',
      entityId: id,
      previousState: existing,
    });
    return { deleted: true };
  }

  async createService(partnerId: string, dto: any, actorId?: string) {
    await this.getPartnerById(partnerId);
    const name = String(dto?.name || '').trim();
    if (!name) {
      throw new BadRequestException('Shipping service name is required.');
    }
    this.validateServiceConstraints(dto);
    const validZones = await this.validateZoneIds(dto?.applicableZoneIds);

    const dup = await (this.prisma as any).shippingService.findFirst({
      where: { partnerId, name },
    });
    if (dup) {
      throw new ConflictException(
        `Service '${name}' already exists for this shipping partner.`,
      );
    }

    const created = await (this.prisma as any).shippingService.create({
      data: {
        partnerId,
        name,
        serviceType: dto?.serviceType || 'SURFACE',
        minWeightGrams:
          dto?.minWeightGrams !== undefined && dto?.minWeightGrams !== ''
            ? Number(dto.minWeightGrams)
            : null,
        maxWeightGrams:
          dto?.maxWeightGrams !== undefined && dto?.maxWeightGrams !== ''
            ? Number(dto.maxWeightGrams)
            : null,
        maxLengthMm:
          dto?.maxLengthMm !== undefined && dto?.maxLengthMm !== ''
            ? Number(dto.maxLengthMm)
            : null,
        maxWidthMm:
          dto?.maxWidthMm !== undefined && dto?.maxWidthMm !== ''
            ? Number(dto.maxWidthMm)
            : null,
        maxHeightMm:
          dto?.maxHeightMm !== undefined && dto?.maxHeightMm !== ''
            ? Number(dto.maxHeightMm)
            : null,
        estimatedMinDays:
          dto?.estimatedMinDays !== undefined && dto?.estimatedMinDays !== ''
            ? Number(dto.estimatedMinDays)
            : null,
        estimatedMaxDays:
          dto?.estimatedMaxDays !== undefined && dto?.estimatedMaxDays !== ''
            ? Number(dto.estimatedMaxDays)
            : null,
        isFreeShippingEligible: Boolean(dto?.isFreeShippingEligible ?? false),
        applicableZoneIds: validZones,
        displayOrder: Number(dto?.displayOrder) || 0,
        isActive: dto?.isActive ?? true,
        isArchived: false,
      },
    });

    await this.auditService.log({
      actorId,
      action: 'SHIPPING_SERVICE_CREATED',
      entity: 'ShippingService',
      entityId: created.id,
      newState: created,
    });

    return created;
  }

  async updateService(serviceId: string, dto: any, actorId?: string) {
    const existing = await (this.prisma as any).shippingService.findUnique({
      where: { id: serviceId },
    });
    if (!existing) {
      throw new NotFoundException(`Shipping service '${serviceId}' not found`);
    }
    this.validateServiceConstraints({
      ...existing,
      ...dto,
    });
    const validZones =
      dto?.applicableZoneIds !== undefined
        ? await this.validateZoneIds(dto.applicableZoneIds)
        : undefined;

    const updated = await (this.prisma as any).shippingService.update({
      where: { id: serviceId },
      data: {
        ...(dto?.name !== undefined && { name: String(dto.name).trim() }),
        ...(dto?.serviceType !== undefined && { serviceType: dto.serviceType }),
        ...(dto?.minWeightGrams !== undefined && {
          minWeightGrams:
            dto.minWeightGrams !== '' && dto.minWeightGrams !== null
              ? Number(dto.minWeightGrams)
              : null,
        }),
        ...(dto?.maxWeightGrams !== undefined && {
          maxWeightGrams:
            dto.maxWeightGrams !== '' && dto.maxWeightGrams !== null
              ? Number(dto.maxWeightGrams)
              : null,
        }),
        ...(dto?.maxLengthMm !== undefined && {
          maxLengthMm:
            dto.maxLengthMm !== '' && dto.maxLengthMm !== null
              ? Number(dto.maxLengthMm)
              : null,
        }),
        ...(dto?.maxWidthMm !== undefined && {
          maxWidthMm:
            dto.maxWidthMm !== '' && dto.maxWidthMm !== null
              ? Number(dto.maxWidthMm)
              : null,
        }),
        ...(dto?.maxHeightMm !== undefined && {
          maxHeightMm:
            dto.maxHeightMm !== '' && dto.maxHeightMm !== null
              ? Number(dto.maxHeightMm)
              : null,
        }),
        ...(dto?.estimatedMinDays !== undefined && {
          estimatedMinDays:
            dto.estimatedMinDays !== '' && dto.estimatedMinDays !== null
              ? Number(dto.estimatedMinDays)
              : null,
        }),
        ...(dto?.estimatedMaxDays !== undefined && {
          estimatedMaxDays:
            dto.estimatedMaxDays !== '' && dto.estimatedMaxDays !== null
              ? Number(dto.estimatedMaxDays)
              : null,
        }),
        ...(dto?.isFreeShippingEligible !== undefined && {
          isFreeShippingEligible: Boolean(dto.isFreeShippingEligible),
        }),
        ...(validZones !== undefined && { applicableZoneIds: validZones }),
        ...(dto?.displayOrder !== undefined && {
          displayOrder: Number(dto.displayOrder) || 0,
        }),
        ...(dto?.isActive !== undefined && { isActive: Boolean(dto.isActive) }),
      },
    });

    await this.auditService.log({
      actorId,
      action: 'SHIPPING_SERVICE_UPDATED',
      entity: 'ShippingService',
      entityId: serviceId,
      previousState: existing,
      newState: updated,
    });

    return updated;
  }

  async deleteOrArchiveService(serviceId: string, actorId?: string) {
    const existing = await (this.prisma as any).shippingService.findUnique({
      where: { id: serviceId },
    });
    if (!existing) {
      throw new NotFoundException(`Shipping service '${serviceId}' not found`);
    }

    const [rateCardCount, orderCount] = await Promise.all([
      this.prisma.shippingRateCard.count({ where: { serviceId } as any }),
      this.prisma.order.count({ where: { shippingServiceId: serviceId } as any }),
    ]);

    if (rateCardCount > 0 || orderCount > 0) {
      const archived = await (this.prisma as any).shippingService.update({
        where: { id: serviceId },
        data: { isArchived: true, isActive: false },
      });
      await this.auditService.log({
        actorId,
        action: 'SHIPPING_SERVICE_ARCHIVED',
        entity: 'ShippingService',
        entityId: serviceId,
        previousState: existing,
        newState: archived,
        reason: 'Archived safely because service is referenced by rate cards or orders.',
      });
      return { archived: true, service: archived };
    }

    await (this.prisma as any).shippingService.delete({ where: { id: serviceId } });
    await this.auditService.log({
      actorId,
      action: 'SHIPPING_SERVICE_DELETED',
      entity: 'ShippingService',
      entityId: serviceId,
      previousState: existing,
    });
    return { deleted: true };
  }
}
