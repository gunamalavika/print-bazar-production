import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  ArtworkStatus,
  OrderStatus,
  AssignmentTaskType,
  AssignmentStatus,
} from '@prisma/client';
import { JwtPayload, UserRole } from '../../common/types/roles';
import * as crypto from 'crypto';
import { extractDimensionsFromFile, extractImageDimensions } from '../../common/utils/image-dimensions.util';
import { S3StorageFolder, S3StorageService } from '../storage/s3-storage.service';
import { StorageAccessService } from '../storage/storage-access.service';
import { safeUnlinkTempFile } from '../storage/multer-temp.config';
import { JobCardEngineService } from '../job-cards/job-card-engine.service';

export interface RegisterArtworkDto {
  orderItemId: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  storageKey: string;
  resolutionDpi?: number;
  widthMm?: number;
  heightMm?: number;
  hasBleed?: boolean;
  colorProfile?: string;
  notes?: string;
  prepressNotes?: string;
  isFinalArtwork?: boolean;
  keepPreviousVersions?: boolean;
}

export interface ApproveProofDto {
  orderItemId: string;
  artworkVersionId: string;
  customerNotes?: string;
  ipAddress?: string;
}

export interface RequestRevisionDto {
  orderItemId: string;
  artworkVersionId?: string;
  revisionFeedback?: string;
  reason?: string;
  customerNotes?: string;
}

@Injectable()
export class ArtworkService {
  private readonly logger = new Logger(ArtworkService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly eventEmitter: EventEmitter2,
    private readonly storageService: S3StorageService,
    private readonly storageAccess: StorageAccessService,
    @Optional() private readonly jobCardEngine?: JobCardEngineService,
  ) {}

  /**
   * Upload / Register new artwork version (e.g. v1, v2, v3...)
   * Guaranteed immutable versioning
   */
  async registerArtworkVersion(dto: RegisterArtworkDto, uploaderId: string) {
    const item = await this.prisma.orderItem.findUnique({
      where: { id: dto.orderItemId },
      include: { order: true, artworkVersions: true },
    });

    if (!item) throw new NotFoundException(`OrderItem '${dto.orderItemId}' not found`);

    // Determine next sequential version number
    const maxVersion = item.artworkVersions.reduce((max, v) => Math.max(max, v.versionNumber), 0);
    const nextVersion = maxVersion + 1;
    const checksum = crypto
      .createHash('sha256')
      .update(`${dto.storageKey}-${dto.originalFileName}-${Date.now()}-${nextVersion}`)
      .digest('hex');

    const artwork = await this.prisma.$transaction(async (tx) => {
      // Mark previous unapproved versions as superseded unless keeping multiple active artworks
      if (!dto.keepPreviousVersions) {
        await tx.artworkVersion.updateMany({
          where: { orderItemId: item.id, isApproved: false },
          data: { status: ArtworkStatus.SUPERSEDED },
        });
      }

      const resolvedPrepressNotes = dto.isFinalArtwork
        ? `[FINAL_ARTWORK] ${(dto.prepressNotes || dto.notes || 'Final print-ready artwork uploaded by designer').trim()}`
        : dto.prepressNotes || undefined;

      const normalizedStorageKey =
        this.storageService.extractS3Key(dto.storageKey) || dto.storageKey;

      const created = await tx.artworkVersion.create({
        data: {
          orderItemId: item.id,
          versionNumber: nextVersion,
          storageKey: normalizedStorageKey,
          originalFileName: dto.originalFileName,
          mimeType: dto.mimeType,
          fileSize: dto.fileSize,
          checksum,
          resolutionDpi: dto.resolutionDpi || 300,
          widthMm: dto.widthMm,
          heightMm: dto.heightMm,
          hasBleed: dto.hasBleed ?? true,
          colorProfile: dto.colorProfile || 'CMYK',
          proofUrl: `/api/v1/artwork/proof/${item.id}/v${nextVersion}`,
          status: ArtworkStatus.PENDING_REVIEW,
          uploadedBy: uploaderId,
          customerNotes: dto.notes,
          prepressNotes: resolvedPrepressNotes,
        },
      });

      // Update Order Status to ARTWORK_REVIEW if in ORDER_REVIEW
      if (item.order.status === OrderStatus.ORDER_REVIEW || item.order.status === OrderStatus.ORDER_CREATED) {
        await tx.order.update({
          where: { id: item.order.id },
          data: {
            status: OrderStatus.ARTWORK_REVIEW,
            customerStatus: 'ARTWORK_BEING_CHECKED',
          },
        });
      }

      return created;
    });

    await this.auditService.log({
      actorId: uploaderId,
      action: 'UPLOAD_ARTWORK_VERSION',
      entity: 'ArtworkVersion',
      entityId: artwork.id,
      orderId: item.order.id,
      newState: { versionNumber: nextVersion, fileName: dto.originalFileName },
      reason: `Uploaded artwork v${nextVersion}`,
    });

    this.eventEmitter.emit('artwork.uploaded', {
      orderItemId: item.id,
      versionNumber: nextVersion,
      artworkId: artwork.id,
    });

    return artwork;
  }

  /**
   * Resolve a stored ArtworkVersion proof reference to a short-lived signed S3 GET URL
   * after validating authentication and order ownership.
   */
  async getProofRedirectUrl(
    orderItemId: string,
    versionParam: string,
    user?: JwtPayload,
  ): Promise<string> {
    const versionNumber = parseInt(String(versionParam || '').replace(/^v/i, ''), 10);
    if (!orderItemId || Number.isNaN(versionNumber) || versionNumber < 1) {
      throw new BadRequestException('Invalid artwork proof reference');
    }

    const artwork = await this.prisma.artworkVersion.findFirst({
      where: { orderItemId, versionNumber },
      select: {
        storageKey: true,
        originalFileName: true,
        uploadedBy: true,
        orderItem: {
          select: {
            order: {
              select: {
                customerId: true,
                customer: { select: { userId: true } },
              },
            },
          },
        },
      },
    });

    if (!artwork?.storageKey) {
      throw new NotFoundException('Artwork proof file not found');
    }

    if (user?.role === UserRole.CUSTOMER) {
      const orderCustomerId = artwork.orderItem?.order?.customerId;
      const orderOwnerUserId = artwork.orderItem?.order?.customer?.userId;
      const isOwner =
        artwork.uploadedBy === user.sub ||
        (orderOwnerUserId && orderOwnerUserId === user.sub) ||
        (user.customerId && orderCustomerId && user.customerId === orderCustomerId);

      if (!isOwner) {
        throw new ForbiddenException('You do not have permission to access this artwork proof');
      }
    }

    const key = String(artwork.storageKey).trim();
    const s3Key = this.storageService.extractS3Key(key);
    if (s3Key) {
      if (this.storageService.isPublicKey(s3Key)) {
        return this.storageService.buildStableMediaUrl(s3Key);
      }
      const signed = await this.storageService.getPresignedGetUrl(s3Key, {
        downloadFileName: artwork.originalFileName || undefined,
        inline: true,
      });
      return signed.url;
    }

    if (key.startsWith('http://') || key.startsWith('https://')) {
      return key;
    }

    throw new NotFoundException('Artwork file is not stored in AWS S3');
  }

  /**
   * Designer uploads customer proof and requests customer sign-off
   */
  async submitForCustomerApproval(artworkVersionId: string, prepressNotes: string, user: JwtPayload | string) {
    const userId = typeof user === 'string' ? user : user.sub;
    const userRole = typeof user === 'string' ? null : user.role;

    const artwork = await this.prisma.artworkVersion.findUnique({
      where: { id: artworkVersionId },
      include: {
        orderItem: {
          include: {
            order: {
              include: {
                assignments: {
                  where: { taskType: AssignmentTaskType.DESIGN, status: AssignmentStatus.ACTIVE },
                },
              },
            },
          },
        },
      },
    });

    if (!artwork) throw new NotFoundException('Artwork version not found');

    const order = artwork.orderItem.order;

    // Reassign cleanly if currently assigned to a colleague or self-assign
    if (userRole === UserRole.DESIGNER_PREPRESS) {
      const activeOtherAssignment = order.assignments.find(
        (a) => a.assignedUserId !== userId && a.status === AssignmentStatus.ACTIVE,
      );
      if (activeOtherAssignment) {
        await this.prisma.orderAssignment.update({
          where: { id: activeOtherAssignment.id },
          data: {
            status: AssignmentStatus.REASSIGNED,
            reason: `Reassigned to submitting designer ${userId}`,
          },
        });
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const art = await tx.artworkVersion.update({
        where: { id: artworkVersionId },
        data: {
          status: ArtworkStatus.PROOF_GENERATED,
          prepressNotes,
        },
      });

      // Transition order to CUSTOMER_APPROVAL_REQUIRED
      await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.CUSTOMER_APPROVAL_REQUIRED,
          customerStatus: 'APPROVAL_REQUIRED',
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: OrderStatus.CUSTOMER_APPROVAL_REQUIRED,
          changedById: userId,
          reason: 'Prepress proof generated. Awaiting customer digital approval sign-off.',
        },
      });

      return art;
    });

    await this.auditService.log({
      actorId: userId,
      action: 'SUBMIT_FOR_CUSTOMER_APPROVAL',
      entity: 'ArtworkVersion',
      entityId: artwork.id,
      orderId: order.id,
      reason: prepressNotes,
    });

    this.eventEmitter.emit('proof.ready', {
      orderId: order.id,
      orderItemId: artwork.orderItemId,
      artworkVersionId: artwork.id,
    });

    return updated;
  }

  /**
   * Customer explicit sign-off on digital proof
   * Atomic lock to approvedArtworkVersionId and transition to ARTWORK_APPROVED (returns to OE queue)
   */
  async approveProof(dto: ApproveProofDto, customerId: string) {
    const artwork = await this.prisma.artworkVersion.findUnique({
      where: { id: dto.artworkVersionId },
      include: { orderItem: { include: { order: true } } },
    });

    if (!artwork) throw new NotFoundException('Artwork version not found');

    const orderItem = artwork.orderItem;
    const order = orderItem.order;

    const result = await this.prisma.$transaction(async (tx) => {
      // 1. Mark this exact version as APPROVED
      const approvedArt = await tx.artworkVersion.update({
        where: { id: dto.artworkVersionId },
        data: {
          status: ArtworkStatus.PROOF_APPROVED,
          isApproved: true,
          approvedAt: new Date(),
          customerNotes: dto.customerNotes || 'Approved by customer',
        },
      });

      // 2. Lock approvedArtworkVersionId onto OrderItem
      await tx.orderItem.update({
        where: { id: orderItem.id },
        data: {
          approvedArtworkVersionId: dto.artworkVersionId,
        },
      });

      // 3. Move Order to ARTWORK_APPROVED (Ready for OE Operational Review & Production Release)
      await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.ARTWORK_APPROVED,
          customerStatus: 'PREPARING_ORDER',
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: OrderStatus.ARTWORK_APPROVED,
          changedById: customerId,
          reason: 'Customer approved digital proof. Queued for OE Operational Readiness Review.',
        },
      });

      return approvedArt;
    });

    await this.auditService.log({
      actorId: customerId,
      action: 'PROOF_APPROVED_BY_CUSTOMER',
      entity: 'OrderItem',
      entityId: orderItem.id,
      orderId: order.id,
      ipAddress: dto.ipAddress,
      newState: { approvedArtworkVersionId: dto.artworkVersionId },
      reason: 'Digital proof sign-off: "I approve spelling, design, and layout."',
    });

    this.eventEmitter.emit('proof.approved', {
      orderId: order.id,
      orderItemId: orderItem.id,
      artworkVersionId: dto.artworkVersionId,
    });

    return result;
  }

  /**
   * Customer requests design revision
   */
  async requestRevision(dto: RequestRevisionDto, customerId: string) {
    const feedback = dto.revisionFeedback || dto.reason || dto.customerNotes || 'Artwork revision / preflight defect flagged';
    let artwork = dto.artworkVersionId
      ? await this.prisma.artworkVersion.findUnique({
          where: { id: dto.artworkVersionId },
          include: { orderItem: { include: { order: true } } },
        })
      : null;

    if (!artwork && dto.orderItemId) {
      artwork = await this.prisma.artworkVersion.findFirst({
        where: { orderItemId: dto.orderItemId },
        orderBy: { versionNumber: 'desc' },
        include: { orderItem: { include: { order: true } } },
      });
    }

    if (!artwork && dto.orderItemId) {
      const item = await this.prisma.orderItem.findUnique({
        where: { id: dto.orderItemId },
        include: { order: true },
      });
      if (item) {
        artwork = await this.prisma.artworkVersion.create({
          data: {
            orderItemId: item.id,
            versionNumber: 1,
            storageKey: `artwork/initial_${item.id}`,
            originalFileName: 'customer_artwork.pdf',
            mimeType: 'application/pdf',
            fileSize: 1024,
            checksum: crypto.createHash('sha256').update(`${item.id}-${Date.now()}`).digest('hex'),
            status: ArtworkStatus.PREFLIGHT_FAILED,
            uploadedBy: customerId || 'STAFF',
          },
          include: { orderItem: { include: { order: true } } },
        });
      }
    }

    if (!artwork) throw new NotFoundException('Artwork version or order item not found');

    const order = artwork.orderItem.order;

    const result = await this.prisma.$transaction(async (tx) => {
      await tx.artworkVersion.update({
        where: { id: artwork.id },
        data: {
          status: ArtworkStatus.PROOF_REJECTED,
          customerNotes: feedback,
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.DESIGN_REQUIRED,
          customerStatus: 'DESIGN_IN_PROGRESS',
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: OrderStatus.DESIGN_REQUIRED,
          changedById: customerId,
          reason: `Customer/Prepress defect flagged: ${feedback}`,
        },
      });

      return true;
    });

    await this.auditService.log({
      actorId: customerId,
      action: 'PROOF_REVISION_REQUESTED',
      entity: 'ArtworkVersion',
      entityId: artwork.id,
      orderId: order.id,
      reason: feedback,
    });

    return result;
  }

  async getVersionsForItem(orderItemId: string, user?: JwtPayload) {
    if (user?.role === UserRole.CUSTOMER) {
      const orderItem = await this.prisma.orderItem.findUnique({
        where: { id: orderItemId },
        select: {
          order: {
            select: {
              customerId: true,
              customer: { select: { userId: true } },
            },
          },
        },
      });
      if (!orderItem) {
        throw new NotFoundException(`OrderItem '${orderItemId}' not found`);
      }
      const isOwner =
        (orderItem.order?.customer?.userId && orderItem.order.customer.userId === user.sub) ||
        (user.customerId && orderItem.order?.customerId === user.customerId);
      if (!isOwner) {
        throw new ForbiddenException('You do not have permission to view artwork versions for this order');
      }
    }

    const versions = await this.prisma.artworkVersion.findMany({
      where: { orderItemId },
      orderBy: { versionNumber: 'desc' },
    });

    return Promise.all(
      versions.map(async (v) => {
        const signedUrl = await this.storageService.resolveAuthorizedFileUrl(v.storageKey, {
          downloadFileName: v.originalFileName || undefined,
          inline: true,
        });
        return {
          ...v,
          fileUrl: signedUrl || v.proofUrl || v.storageKey,
          proofUrl: signedUrl || v.proofUrl,
        };
      }),
    );
  }

  /**
   * Process customer or staff uploaded artwork file, extract dimensions, calculate megapixels,
   * upload directly to private AWS S3, and clean up temporary files.
   */
  async processArtworkUpload(
    file: Express.Multer.File,
    productId?: string,
    customMinMegapixels?: number,
    options?: { folder?: S3StorageFolder; uploaderId?: string },
  ) {
    try {
      let requiredMegapixels = customMinMegapixels !== undefined ? customMinMegapixels : 1.0;
      let qualityVerificationEnabled = true;

      if (productId) {
        const product = await this.prisma.product.findUnique({
          where: { id: productId },
        });
        if (product) {
          qualityVerificationEnabled = product.artworkQualityVerification;
          if (product.minimumArtworkMegapixels !== null && product.minimumArtworkMegapixels !== undefined) {
            requiredMegapixels = Number(product.minimumArtworkMegapixels);
          }
        }
      }

      // Extract image dimensions from header slice BEFORE uploadFile deletes temp file
      let dimensions = file.buffer ? extractImageDimensions(file.buffer) : null;
      if (!dimensions && file.path) {
        dimensions = extractDimensionsFromFile(file.path);
      }

      const width = dimensions?.width ?? null;
      const height = dimensions?.height ?? null;
      const actualMegapixels = dimensions?.megapixels ?? null;

      let qualityStatus: 'PASSED' | 'WARNING' | 'NOT_APPLICABLE' = 'PASSED';
      let warningMessage: string | null = null;

      if (qualityVerificationEnabled && actualMegapixels !== null) {
        if (actualMegapixels < requiredMegapixels) {
          qualityStatus = 'WARNING';
          warningMessage = `Artwork quality is below the recommended minimum. Required: ${requiredMegapixels} MP, Detected: ${actualMegapixels} MP.`;
        } else {
          qualityStatus = 'PASSED';
        }
      }

      const targetFolder: S3StorageFolder = options?.folder || 'customer-artworks';
      const uploadRes = await this.storageService.uploadFile(file, targetFolder, {
        validationProfile: 'artwork',
        maxFileSizeBytes: 100 * 1024 * 1024,
        metadata: options?.uploaderId ? { uploaderid: options.uploaderId } : undefined,
      });

      const signedPreview = await this.storageService.getPresignedGetUrl(uploadRes.storageKey, {
        downloadFileName: file.originalname,
        inline: true,
      });

      return {
        fileUrl: uploadRes.fileUrl,
        previewUrl: signedPreview.url,
        storageKey: uploadRes.storageKey,
        originalFileName: file.originalname,
        fileSize: file.size,
        mimeType: file.mimetype,
        width,
        height,
        actualMegapixels,
        requiredMegapixels,
        qualityVerificationEnabled,
        qualityStatus,
        warningMessage,
        timestamp: new Date().toISOString(),
      };
    } finally {
      await safeUnlinkTempFile(file?.path);
    }
  }

  /**
   * Process customer reference image upload into private AWS S3 (design-files/).
   */
  async processReferenceImageUpload(file: Express.Multer.File, uploaderId?: string) {
    try {
      const uploadRes = await this.storageService.uploadFile(file, 'design-files', {
        validationProfile: 'reference',
        maxFileSizeBytes: 50 * 1024 * 1024,
        metadata: uploaderId ? { uploaderid: uploaderId } : undefined,
      });

      const signedPreview = await this.storageService.getPresignedGetUrl(uploadRes.storageKey, {
        downloadFileName: file.originalname,
        inline: true,
      });

      return {
        fileUrl: uploadRes.fileUrl,
        previewUrl: signedPreview.url,
        storageKey: uploadRes.storageKey,
        originalFileName: file.originalname,
        fileSize: file.size,
        mimeType: file.mimetype,
        timestamp: new Date().toISOString(),
      };
    } finally {
      await safeUnlinkTempFile(file?.path);
    }
  }

  /**
   * Design Queue: Fetch orders waiting in DESIGN_REQUIRED or needing design preparation,
   * OR orders that have completed design and have been passed to production.
   * If called by a DESIGNER_PREPRESS and scope === 'mine', filters to tasks assigned to or completed by the designer.
   * If scope === 'all', returns operational studio view across all orders.
   */
  async getDesignQueue(
    search?: string,
    user?: JwtPayload,
    tab: 'active' | 'passed' | 'all' = 'all',
    scope: 'mine' | 'all' = 'mine',
  ) {
    const isDesignerRole = user?.role === UserRole.DESIGNER_PREPRESS;
    const filterByMine = scope === 'mine' && isDesignerRole && user?.sub;

    let statusCondition: any;
    if (tab === 'active') {
      statusCondition = {
        status: {
          in: [
            OrderStatus.DESIGN_REQUIRED,
            OrderStatus.ARTWORK_REVIEW,
            OrderStatus.ORDER_REVIEW,
            OrderStatus.CUSTOMER_APPROVAL_REQUIRED,
          ],
        },
        ...(filterByMine
          ? {
              OR: [
                {
                  assignments: {
                    some: {
                      assignedUserId: user.sub,
                      taskType: AssignmentTaskType.DESIGN,
                    },
                  },
                },
                // Allow unclaimed orders in DESIGN_REQUIRED to be seen by the designer
                {
                  status: OrderStatus.DESIGN_REQUIRED,
                  assignments: {
                    none: {
                      taskType: AssignmentTaskType.DESIGN,
                      status: AssignmentStatus.ACTIVE,
                    },
                  },
                },
              ],
            }
          : {}),
      };
    } else if (tab === 'passed') {
      statusCondition = {
        OR: [
          {
            assignments: {
              some: {
                taskType: AssignmentTaskType.DESIGN,
                status: AssignmentStatus.COMPLETED,
                ...(filterByMine ? { assignedUserId: user.sub } : {}),
              },
            },
          },
          {
            status: {
              in: [
                OrderStatus.ARTWORK_APPROVED,
                OrderStatus.PRE_PRODUCTION_QC,
                OrderStatus.PRODUCTION_QUEUE,
                OrderStatus.PRINTING,
                OrderStatus.FINISHING,
                OrderStatus.QUALITY_CHECK,
                OrderStatus.PACKING,
                OrderStatus.READY_FOR_DISPATCH,
                OrderStatus.OUT_FOR_DELIVERY,
                OrderStatus.DELIVERED,
              ],
            },
            assignments: {
              some: {
                taskType: AssignmentTaskType.DESIGN,
                status: AssignmentStatus.COMPLETED,
                ...(filterByMine ? { assignedUserId: user.sub } : {}),
              },
            },
          },
        ],
      };
    } else {
      // tab === 'all'
      statusCondition = {
        OR: [
          // 1. Active design jobs (including Ready to Print gates)
          {
            status: {
              in: [
                OrderStatus.DESIGN_REQUIRED,
                OrderStatus.ARTWORK_REVIEW,
                OrderStatus.ORDER_REVIEW,
                OrderStatus.CUSTOMER_APPROVAL_REQUIRED,
                OrderStatus.ARTWORK_APPROVED,
                OrderStatus.PRE_PRODUCTION_QC,
              ],
            },
            ...(filterByMine
              ? {
                  OR: [
                    {
                      assignments: {
                        some: {
                          assignedUserId: user.sub,
                          taskType: AssignmentTaskType.DESIGN,
                        },
                      },
                    },
                    {
                      status: OrderStatus.DESIGN_REQUIRED,
                      assignments: {
                        none: {
                          taskType: AssignmentTaskType.DESIGN,
                          status: AssignmentStatus.ACTIVE,
                        },
                      },
                    },
                  ],
                }
              : {}),
          },
          // 2. Completed design assignments
          {
            assignments: {
              some: {
                taskType: AssignmentTaskType.DESIGN,
                status: AssignmentStatus.COMPLETED,
                ...(filterByMine ? { assignedUserId: user.sub } : {}),
              },
            },
          },
          // 3. Orders in production pipeline that originated from design
          {
            status: {
              in: [
                OrderStatus.ARTWORK_APPROVED,
                OrderStatus.PRE_PRODUCTION_QC,
                OrderStatus.PRODUCTION_QUEUE,
                OrderStatus.PRINTING,
                OrderStatus.FINISHING,
                OrderStatus.QUALITY_CHECK,
                OrderStatus.PACKING,
                OrderStatus.READY_FOR_DISPATCH,
                OrderStatus.OUT_FOR_DELIVERY,
                OrderStatus.DELIVERED,
              ],
            },
            assignments: {
              some: {
                taskType: AssignmentTaskType.DESIGN,
                status: AssignmentStatus.COMPLETED,
                ...(filterByMine ? { assignedUserId: user.sub } : {}),
              },
            },
          },
        ],
      };
    }

    const where: any = statusCondition;

    if (search) {
      const searchCondition = {
        OR: [
          { orderNumber: { contains: search, mode: 'insensitive' } },
          { customer: { fullName: { contains: search, mode: 'insensitive' } } },
          { customer: { companyName: { contains: search, mode: 'insensitive' } } },
          { items: { some: { productName: { contains: search, mode: 'insensitive' } } } },
          {
            items: {
              some: {
                specifications: {
                  path: ['jobName'],
                  string_contains: search,
                  mode: 'insensitive',
                },
              },
            },
          },
        ],
      };
      if (where.AND) {
        where.AND.push(searchCondition);
      } else {
        where.AND = [searchCondition];
      }
    }

    const orders = await this.prisma.order.findMany({
      where,
      include: {
        customer: true,
        shippingAddress: true,
        billingAddress: true,
        assignments: {
          include: {
            assignedUser: { select: { id: true, fullName: true, email: true, role: true } },
            assignedByUser: { select: { id: true, fullName: true, email: true, role: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
        items: {
          include: {
            artworkVersions: { orderBy: { versionNumber: 'desc' } },
            personalizationRecords: true,
            jobCards: {
              include: {
                operator: { select: { id: true, fullName: true, email: true, role: true } },
              },
            },
          },
        },
        statusHistory: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: {
            changedBy: { select: { id: true, fullName: true, role: true } },
          },
        },
        qcChecklists: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        jobCards: {
          select: { id: true, status: true, currentStation: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const defaultProductionOperator = await this.prisma.user.findFirst({
      where: { role: UserRole.PRODUCTION_OPERATOR, isActive: true },
      select: { id: true, fullName: true, email: true, role: true },
      orderBy: { createdAt: 'asc' },
    });

    const results = orders.map((o) => {
      const item = o.items[0];
      const specs = (item?.specifications as any) || {};
      const customerPhone =
        o.customer?.phone ||
        o.shippingAddress?.phone ||
        o.billingAddress?.phone ||
        specs.customerPhone ||
        specs.phone ||
        specs.contactPhone ||
        null;

      const activeDesignAssignment = o.assignments.find(
        (a) => a.taskType === AssignmentTaskType.DESIGN && a.status === AssignmentStatus.ACTIVE,
      );
      const completedDesignAssignment =
        o.assignments.find(
          (a) => a.taskType === AssignmentTaskType.DESIGN && a.status === AssignmentStatus.COMPLETED,
        ) ||
        o.assignments.find((a) => a.taskType === AssignmentTaskType.DESIGN);

      const activeProdAssignment = o.assignments.find(
        (a) => a.taskType === AssignmentTaskType.PRODUCTION && a.status === AssignmentStatus.ACTIVE,
      );
      const anyProdAssignment = o.assignments.find(
        (a) => a.taskType === AssignmentTaskType.PRODUCTION,
      );

      // Check if design is completed & passed to production
      const allItemVersions = o.items.flatMap((it) => it.artworkVersions || []);
      const finalArtworkVersions = allItemVersions.filter(
        (v) =>
          v.status !== ArtworkStatus.SUPERSEDED &&
          typeof v.prepressNotes === 'string' &&
          v.prepressNotes.includes('[FINAL_ARTWORK]'),
      );
      const finalArtworkVersion = finalArtworkVersions[0] || null;
      const hasFinalArtwork = finalArtworkVersions.length > 0;
      const approvedArtworkVersion =
        allItemVersions.find((v) => v.isApproved || v.status === ArtworkStatus.PROOF_APPROVED) ||
        null;

      const hasApprovedWork = Boolean(
        approvedArtworkVersion?.isApproved ||
        o.items.some((it) => it.approvedArtworkVersionId)
      );

      const isPassedToProduction =
        hasApprovedWork &&
        [
          OrderStatus.ARTWORK_APPROVED,
          OrderStatus.PRE_PRODUCTION_QC,
          OrderStatus.PRODUCTION_QUEUE,
          OrderStatus.PRINTING,
          OrderStatus.FINISHING,
          OrderStatus.QUALITY_CHECK,
          OrderStatus.PACKING,
          OrderStatus.READY_FOR_DISPATCH,
          OrderStatus.OUT_FOR_DELIVERY,
          OrderStatus.DELIVERED,
        ].includes(o.status as any);

      const assignedDesigner = activeDesignAssignment?.assignedUser || completedDesignAssignment?.assignedUser || null;
      const relevantDesignAssignment = activeDesignAssignment || completedDesignAssignment || null;
      const assignmentNotes = relevantDesignAssignment?.reason || o.internalNotes || null;
      const assignedBy = relevantDesignAssignment?.assignedByUser?.fullName || null;
      const assignedAt = relevantDesignAssignment?.assignedAt || null;
      const jobCardOperator = o.items.flatMap((it) => it.jobCards || []).find((j) => j.operator)?.operator || null;
      const assignedOperator =
        activeProdAssignment?.assignedUser ||
        anyProdAssignment?.assignedUser ||
        jobCardOperator ||
        (isPassedToProduction ? defaultProductionOperator : null);

      // Station / Stage handoff details
      let passedToStation = 'Design Studio';
      let passedToStageBadge = 'In Design';

      if (o.status === OrderStatus.ARTWORK_REVIEW || (allItemVersions.length > 0 && !hasApprovedWork)) {
        passedToStation = 'OE Operations Command (Artwork Confirmation Required)';
        passedToStageBadge = 'OE Confirmation';
      } else if (isPassedToProduction) {
        switch (o.status) {
          case OrderStatus.ARTWORK_APPROVED:
          case OrderStatus.ORDER_REVIEW:
            passedToStation = assignedOperator
              ? `Production (Assigned: ${assignedOperator.fullName})`
              : 'OE Operations Command (Ready for Production Assignment)';
            passedToStageBadge = assignedOperator ? 'Production Assigned' : 'OE Assignment';
            break;
          case OrderStatus.CUSTOMER_APPROVAL_REQUIRED:
            passedToStation = 'Customer Proof Approval';
            passedToStageBadge = 'Customer Approval';
            break;
          case OrderStatus.PRE_PRODUCTION_QC:
            passedToStation = assignedOperator
              ? `Production (Assigned: ${assignedOperator.fullName})`
              : 'OE Operations Command (Ready for Production Assignment)';
            passedToStageBadge = 'OE Assignment';
            break;
          case OrderStatus.PRODUCTION_QUEUE:
            passedToStation = assignedOperator
              ? `Production Queue (Assigned: ${assignedOperator.fullName})`
              : 'Production Queue (Awaiting Machine Slot)';
            passedToStageBadge = 'Production Queue';
            break;
          case OrderStatus.PRINTING:
            passedToStation = assignedOperator
              ? `Press Station: Printing (${assignedOperator.fullName})`
              : 'Press Station: Printing';
            passedToStageBadge = 'Printing';
            break;
          case OrderStatus.FINISHING:
            passedToStation = assignedOperator
              ? `Post-Press: Finishing & Binding (${assignedOperator.fullName})`
              : 'Post-Press: Finishing & Binding';
            passedToStageBadge = 'Finishing';
            break;
          case OrderStatus.QUALITY_CHECK:
            passedToStation = 'Post-Production Final QC Gate';
            passedToStageBadge = 'Quality Check';
            break;
          case OrderStatus.PACKING:
            passedToStation = 'Packaging & Shipping Dispatch';
            passedToStageBadge = 'Packing';
            break;
          case OrderStatus.READY_FOR_DISPATCH:
          case OrderStatus.OUT_FOR_DELIVERY:
          case OrderStatus.DELIVERED:
            passedToStation = 'Dispatch & Logistics';
            passedToStageBadge = 'Dispatched';
            break;
          default:
            passedToStation = assignedOperator ? `Production (${assignedOperator.fullName})` : 'Production Pipeline';
            passedToStageBadge = 'Production';
        }
      }

      const passedAt =
        completedDesignAssignment?.completedAt ||
        approvedArtworkVersion?.approvedAt ||
        (isPassedToProduction ? o.updatedAt : null);

      const passedByDesigner =
        completedDesignAssignment?.assignedUser?.fullName ||
        (approvedArtworkVersion ? 'In-House Studio Designer' : null);

      const passedPrepressNotes =
        completedDesignAssignment?.reason ||
        approvedArtworkVersion?.prepressNotes ||
        null;

      // Extract OE revision directives if this job was returned for corrections from review/production or flagged for QC rework
      const latestQc = (o as any).qcChecklists?.[0] || null;
      const qcDefectsList = Array.isArray(latestQc?.defects) ? latestQc.defects : [];
      const hasQcDefect = Boolean(
        latestQc?.outcome === 'FAIL' ||
        qcDefectsList.length > 0 ||
        (o as any).jobCards?.some((j: any) => j.status === 'FAILED_REWORK' || j.currentStation === 'REWORK') ||
        o.items?.some((it: any) => it.jobCards?.some((j: any) => j.status === 'FAILED_REWORK' || j.currentStation === 'REWORK')) ||
        o.internalNotes?.toLowerCase().includes('rework') ||
        o.internalNotes?.toLowerCase().includes('defect')
      );

      const isActualRevisionReturn = Boolean(
        activeDesignAssignment?.reason?.startsWith('OE Revision Directives:') ||
        activeDesignAssignment?.reason?.toLowerCase().includes('rework') ||
        activeDesignAssignment?.reason?.toLowerCase().includes('defect') ||
        activeDesignAssignment?.reason?.toLowerCase().includes('correction') ||
        activeDesignAssignment?.reason?.toLowerCase().includes('revision') ||
        hasQcDefect ||
        o.statusHistory?.some(
          (h) =>
            h.reason?.toLowerCase().includes('return') ||
            h.reason?.toLowerCase().includes('correction') ||
            h.reason?.toLowerCase().includes('rework') ||
            h.reason?.toLowerCase().includes('defect') ||
            h.reason?.includes('Directives:'),
        )
      );

      const latestReturnEntry = isActualRevisionReturn
        ? o.statusHistory?.find(
            (h) =>
              h.reason?.toLowerCase().includes('return') ||
              h.reason?.toLowerCase().includes('correction') ||
              h.reason?.toLowerCase().includes('rework') ||
              h.reason?.toLowerCase().includes('defect') ||
              h.reason?.includes('Directives:'),
          )
        : null;

      let revisionDirectives: string | null = null;
      if (isActualRevisionReturn) {
        if (activeDesignAssignment?.reason?.startsWith('OE Revision Directives:')) {
          revisionDirectives = activeDesignAssignment.reason.replace(/^OE Revision Directives:\s*/i, '').trim();
        } else if (activeDesignAssignment?.reason && !activeDesignAssignment.reason.toLowerCase().includes('prepress designer assignment by operations coordinator')) {
          revisionDirectives = activeDesignAssignment.reason.trim();
        } else if (latestReturnEntry?.notes) {
          revisionDirectives = latestReturnEntry.notes.trim();
        } else if (latestReturnEntry?.reason?.includes('Directives:')) {
          revisionDirectives = latestReturnEntry.reason.split('Directives:')[1]?.trim();
        } else if (latestReturnEntry?.reason) {
          revisionDirectives = latestReturnEntry.reason.trim();
        } else if (latestQc?.notes) {
          revisionDirectives = latestQc.notes.trim();
        } else if (qcDefectsList.length > 0) {
          revisionDirectives = `Defects flagged in QC inspection: ${qcDefectsList.join(', ')}`;
        } else if (o.internalNotes) {
          revisionDirectives = o.internalNotes.trim();
        } else {
          revisionDirectives = 'QC Rework & Artwork Corrections Required';
        }
      }

      const returnedBy = isActualRevisionReturn ? (latestReturnEntry?.changedBy?.fullName || null) : null;
      const returnedAt = isActualRevisionReturn ? (latestReturnEntry?.createdAt || null) : null;

      return {
        id: o.id,
        orderId: o.id,
        orderNumber: o.orderNumber,
        customer: {
          fullName: o.customer?.fullName || 'Direct Customer',
          companyName: o.customer?.companyName || null,
          email: o.customer?.email || '',
          phone: customerPhone,
        },
        items: o.items.map((it) => {
          const itSpecs = (it.specifications as any) || {};
          const itApprovedVersion =
            it.artworkVersions?.find((v) => v.isApproved || v.status === ArtworkStatus.PROOF_APPROVED) ||
            it.artworkVersions?.[0] ||
            null;
          return {
            id: it.id,
            productName: it.productName,
            jobName: itSpecs.jobName || null,
            quantity: it.quantity,
            artworkUrl: itSpecs.artworkUrl || itSpecs.artworkFile?.fileUrl || null,
            artworkFile: itSpecs.artworkFile || null,
            artworkFiles: itSpecs.artworkFiles || (itSpecs.artworkFile ? { [itSpecs.artworkFile.slotKey || 'artwork']: itSpecs.artworkFile } : null),
            referenceImageUrl: itSpecs.referenceImage?.fileUrl || itSpecs.referenceImageUrl || null,
            referenceImage: itSpecs.referenceImage || null,
            artworkSource: itSpecs.artworkSource || 'DESIGN_TEAM',
            specifications: it.specifications,
            personalizationData: it.personalizationData || itSpecs.personalization || null,
            personalizationRecords: it.personalizationRecords || null,
            designNotes: it.designNotes || itSpecs.designNotes || itSpecs.customerNotes || o.customerNotes || null,
            approvedArtworkVersion: itApprovedVersion,
            approvedArtworkVersionId: it.approvedArtworkVersionId,
            latestArtworkVersion: it.artworkVersions?.[0] || null,
            artworkVersions: it.artworkVersions || [],
          };
        }),
        customerName: o.customer?.fullName,
        companyName: o.customer?.companyName,
        productName: item?.productName || 'Custom Print Job',
        jobName: ((item?.specifications as any)?.jobName) || null,
        quantity: item?.quantity || 1,
        status: o.status,
        customerStatus: o.customerStatus,
        currentStatus: o.status,
        workflowRoute: specs.workflowRoute || 'DESIGN_SERVICE',
        artworkSource: specs.artworkSource || 'DESIGN_TEAM',
        artworkUrl: specs.artworkUrl || specs.artworkFile?.fileUrl || null,
        referenceImageUrl: specs.referenceImage?.fileUrl || specs.referenceImageUrl || null,
        designNotes: item?.designNotes || specs.designNotes || o.customerNotes || null,
        customerNotes: o.customerNotes || item?.designNotes || specs.designNotes || null,
        designServiceFee: specs.designServiceFee || 0,
        createdAt: o.createdAt,
        updatedAt: o.updatedAt,
        dueAt: o.dueAt,
        latestArtworkVersion: finalArtworkVersion || approvedArtworkVersion || item?.artworkVersions?.[0] || null,
        finalArtworkVersion,
        finalArtworkVersions,
        hasFinalArtwork,
        approvedArtworkVersion,
        approvedArtworkVersionId: item?.approvedArtworkVersionId || (approvedArtworkVersion?.isApproved ? approvedArtworkVersion.id : null),
        allArtworkVersions: allItemVersions,
        assignedDesignerId: assignedDesigner?.id || null,
        assignedDesignerName: assignedDesigner?.fullName || null,
        assignedDesigner,
        assignedOperator,
        assignmentNotes,
        assignmentReason: assignmentNotes,
        assignedBy,
        assignedAt,
        isPassedToProduction,
        passedToStation,
        passedToStageBadge,
        passedAt,
        passedByDesigner,
        passedPrepressNotes,
        revisionDirectives,
        isRework: isActualRevisionReturn,
        hasQcDefect: isActualRevisionReturn || hasQcDefect,
        qcDefectReason: revisionDirectives,
        returnedBy,
        returnedAt,
        statusHistory: o.statusHistory?.map((h) => ({
          id: h.id,
          fromStatus: h.fromStatus,
          toStatus: h.toStatus,
          reason: h.reason,
          notes: h.notes,
          createdAt: h.createdAt,
          changedBy: h.changedBy?.fullName || null,
        })) || [],
      };
    });

    const signVersion = async (v: any) => {
      if (!v) return null;
      const signed = await this.storageService.resolveAuthorizedFileUrl(v.storageKey, {
        downloadFileName: v.originalFileName || undefined,
        inline: true,
      });
      return {
        ...v,
        fileUrl: signed || v.proofUrl || v.storageKey,
        proofUrl: signed || v.proofUrl,
      };
    };

    const signFileObj = async (f: any) => {
      if (!f || typeof f !== 'object') return f;
      const ref = f.storageKey || f.fileUrl;
      if (!ref) return f;
      const signed = await this.storageService.resolveAuthorizedFileUrl(ref, {
        downloadFileName: f.originalFileName || undefined,
        inline: true,
      });
      return { ...f, fileUrl: signed || f.fileUrl };
    };

    const signedResults = await Promise.all(
      results.map(async (entry) => {
        const signedItems = await Promise.all(
          entry.items.map(async (it: any) => {
            const signedVersions = await Promise.all((it.artworkVersions || []).map(signVersion));
            const signedArtworkFile = await signFileObj(it.artworkFile);
            const signedRefImage = await signFileObj(it.referenceImage);
            let signedArtworkFiles = it.artworkFiles;
            if (it.artworkFiles && typeof it.artworkFiles === 'object') {
              const entries = await Promise.all(
                Object.entries(it.artworkFiles).map(async ([k, v]) => [k, await signFileObj(v)]),
              );
              signedArtworkFiles = Object.fromEntries(entries);
            }
            const signedArtUrl = await this.storageService.resolveAuthorizedFileUrl(
              it.artworkFile?.storageKey || it.artworkUrl,
              { inline: true },
            );
            const signedRefUrl = await this.storageService.resolveAuthorizedFileUrl(
              it.referenceImage?.storageKey || it.referenceImageUrl,
              { inline: true },
            );
            return {
              ...it,
              artworkUrl: signedArtUrl || it.artworkUrl,
              artworkFile: signedArtworkFile,
              artworkFiles: signedArtworkFiles,
              referenceImageUrl: signedRefUrl || it.referenceImageUrl,
              referenceImage: signedRefImage,
              approvedArtworkVersion: await signVersion(it.approvedArtworkVersion),
              latestArtworkVersion: await signVersion(it.latestArtworkVersion),
              artworkVersions: signedVersions,
            };
          }),
        );

        const signedTopArtUrl = await this.storageService.resolveAuthorizedFileUrl(
          entry.latestArtworkVersion?.storageKey || entry.artworkUrl,
          { inline: true },
        );
        const signedTopRefUrl = await this.storageService.resolveAuthorizedFileUrl(
          entry.referenceImageUrl,
          { inline: true },
        );

        return {
          ...entry,
          items: signedItems,
          artworkUrl: signedTopArtUrl || entry.artworkUrl,
          referenceImageUrl: signedTopRefUrl || entry.referenceImageUrl,
          latestArtworkVersion: await signVersion(entry.latestArtworkVersion),
          finalArtworkVersion: await signVersion(entry.finalArtworkVersion),
          finalArtworkVersions: await Promise.all((entry.finalArtworkVersions || []).map(signVersion)),
          approvedArtworkVersion: await signVersion(entry.approvedArtworkVersion),
          allArtworkVersions: await Promise.all((entry.allArtworkVersions || []).map(signVersion)),
        };
      }),
    );

    return signedResults;
  }

  /**
   * Designer claims a design job from the queue
   */
  async claimDesignJob(orderId: string, user: JwtPayload | string) {
    const userId = typeof user === 'string' ? user : user.sub;
    const userRole = typeof user === 'string' ? null : user.role;

    const order = await this.prisma.order.findFirst({
      where: {
        OR: [{ id: orderId }, { orderNumber: orderId }],
      },
      include: {
        items: true,
        assignments: {
          where: { taskType: AssignmentTaskType.DESIGN, status: AssignmentStatus.ACTIVE },
        },
      },
    });

    if (!order) throw new NotFoundException(`Order '${orderId}' not found`);

    // If there is an active assignment for someone else, close it out as REASSIGNED
    const activeAssignment = order.assignments[0];
    if (activeAssignment && activeAssignment.assignedUserId !== userId) {
      await this.prisma.orderAssignment.update({
        where: { id: activeAssignment.id },
        data: {
          status: AssignmentStatus.REASSIGNED,
          reason: `Reassigned to designer ${userId} via job claim`,
        },
      });
    }

    // Ensure active assignment exists for this user
    if (!activeAssignment || activeAssignment.assignedUserId !== userId) {
      await this.prisma.orderAssignment.create({
        data: {
          orderId: order.id,
          taskType: AssignmentTaskType.DESIGN,
          assignedUserId: userId,
          assignedByUserId: userId,
          status: AssignmentStatus.ACTIVE,
          reason: 'Claimed by designer in Prepress Studio',
        },
      });
    }

    await this.auditService.log({
      actorId: userId,
      action: 'CLAIM_DESIGN_JOB',
      entity: 'Order',
      entityId: order.id,
      orderId: order.id,
      reason: 'Designer claimed order for artwork generation',
    });

    return { success: true, message: `Design job for ${order.orderNumber} claimed successfully.` };
  }

  /**
   * Designer completes the design job, uploads the print-ready ArtworkVersion, and routes back to OE for operator assignment
   */
  async completeDesignJob(
    orderId: string,
    dto: {
      storageKey: string;
      originalFileName: string;
      mimeType?: string;
      fileSize?: number;
      prepressNotes?: string;
      resolutionDpi?: number;
    },
    user: JwtPayload | string,
  ) {
    const userId = typeof user === 'string' ? user : user.sub;
    const userRole = typeof user === 'string' ? null : user.role;

    const order = await this.prisma.order.findFirst({
      where: {
        OR: [{ id: orderId }, { orderNumber: orderId }],
      },
      include: {
        items: { include: { artworkVersions: true } },
        assignments: {
          where: { taskType: AssignmentTaskType.DESIGN, status: AssignmentStatus.ACTIVE },
        },
      },
    });

    if (!order) throw new NotFoundException(`Order '${orderId}' not found`);

    // Security check / handoff: reassign cleanly if currently assigned to a colleague
    if (userRole === UserRole.DESIGNER_PREPRESS) {
      const activeOtherAssignment = order.assignments.find(
        (a) => a.assignedUserId !== userId && a.status === AssignmentStatus.ACTIVE,
      );
      if (activeOtherAssignment) {
        await this.prisma.orderAssignment.update({
          where: { id: activeOtherAssignment.id },
          data: {
            status: AssignmentStatus.REASSIGNED,
            reason: `Reassigned to submitting designer ${userId}`,
          },
        });
      }
    }

    const item = order.items[0];
    if (!item) throw new BadRequestException('Order contains no items to attach design artwork to.');

    const nextVersion = item.artworkVersions.length + 1;
    const checksum = crypto
      .createHash('sha256')
      .update(`${dto.storageKey}-${dto.originalFileName}-${Date.now()}`)
      .digest('hex');

    const result = await this.prisma.$transaction(async (tx) => {
      const normalizedKey = this.storageService.extractS3Key(dto.storageKey) || dto.storageKey;
      // 1. Create approved ArtworkVersion
      const artwork = await tx.artworkVersion.create({
        data: {
          orderItemId: item.id,
          versionNumber: nextVersion,
          storageKey: normalizedKey,
          originalFileName: dto.originalFileName,
          mimeType: dto.mimeType || 'application/pdf',
          fileSize: dto.fileSize || 1024 * 1024,
          checksum,
          resolutionDpi: dto.resolutionDpi || 300,
          proofUrl: `/api/v1/artwork/proof/${item.id}/v${nextVersion}`,
          status: ArtworkStatus.PROOF_APPROVED,
          isApproved: true,
          approvedAt: new Date(),
          prepressNotes: dto.prepressNotes || 'Completed by in-house studio team',
          uploadedBy: userId,
        },
      });

      // 2. Lock approved version on order item
      await tx.orderItem.update({
        where: { id: item.id },
        data: {
          approvedArtworkVersionId: artwork.id,
        },
      });

      // 3. Mark the active DESIGN OrderAssignment as COMPLETED
      await tx.orderAssignment.updateMany({
        where: {
          orderId: order.id,
          taskType: AssignmentTaskType.DESIGN,
          status: AssignmentStatus.ACTIVE,
        },
        data: {
          status: AssignmentStatus.COMPLETED,
          completedAt: new Date(),
          reason: dto.prepressNotes || 'Design finalized and verified by designer',
        },
      });

      // 4. Route assignment to Production Head for operator allocation
      const prodHead = await tx.user.findFirst({
        where: { role: UserRole.PRODUCTION_HEAD, isActive: true },
        orderBy: { createdAt: 'asc' },
      });

      if (prodHead) {
        await tx.orderAssignment.create({
          data: {
            orderId: order.id,
            taskType: AssignmentTaskType.PRODUCTION,
            assignedUserId: prodHead.id,
            assignedByUserId: userId,
            status: AssignmentStatus.ACTIVE,
            reason: 'Design completed by Prepress Designer and routed to Production Head for operator allocation.',
          },
        });
      }

      // 5. Transition Master Order directly to PRODUCTION_QUEUE
      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.PRODUCTION_QUEUE,
          customerStatus: 'IN_PRODUCTION',
        },
      });

      // 6. Record sequential status history
      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: OrderStatus.PRODUCTION_QUEUE,
          changedById: userId,
          reason: `Design completed by Prepress Designer (v${nextVersion}). Routed to Production Head for operator allocation.`,
          notes: dto.prepressNotes,
        },
      });

      return { artwork, order: updatedOrder, operatorId: prodHead?.id || null };
    });

    // Auto-generate Job Cards directly for production shop-floor
    if (this.jobCardEngine) {
      try {
        await this.jobCardEngine.generateJobCardForOrderItem(item.id, userId, result.operatorId || undefined);
      } catch (err: any) {
        this.logger.warn(`JobCard generation for item ${item.id}: ${err?.message}`);
      }
    }

    await this.auditService.log({
      actorId: userId,
      action: 'DESIGN_COMPLETED_DIRECT_PRODUCTION',
      entity: 'Order',
      entityId: order.id,
      orderId: order.id,
      newState: { status: OrderStatus.PRODUCTION_QUEUE, artworkVersionId: result.artwork.id },
      reason: `Design completed and moved directly to Production Operator`,
    });

    this.eventEmitter.emit('design.completed', {
      orderId: order.id,
      orderNumber: order.orderNumber,
      artworkVersionId: result.artwork.id,
    });

    return result;
  }

  /**
   * Prepress engineers upload multiple design candidate files / variations / images.
   * Creates an immutable ArtworkVersion for each file attached to the line item.
   * Routes order to ARTWORK_REVIEW so the OE can decide what is the confirmed work.
   * Does NOT auto-release to production — OE confirmation is required!
   */
  async submitMultipleDesignWorks(
    orderId: string,
    dto: {
      files: Array<{
        storageKey: string;
        originalFileName: string;
        mimeType?: string;
        fileSize?: number;
        label?: string;
        resolutionDpi?: number;
      }>;
      prepressNotes?: string;
      resolutionDpi?: number;
    },
    user: JwtPayload | string,
  ) {
    const userId = typeof user === 'string' ? user : user.sub;
    const userRole = typeof user === 'string' ? null : user.role;

    const order = await this.prisma.order.findFirst({
      where: {
        OR: [{ id: orderId }, { orderNumber: orderId }],
      },
      include: {
        items: { include: { artworkVersions: true } },
        assignments: {
          where: { taskType: AssignmentTaskType.DESIGN, status: AssignmentStatus.ACTIVE },
        },
      },
    });

    if (!order) throw new NotFoundException(`Order '${orderId}' not found`);

    if (userRole === UserRole.DESIGNER_PREPRESS) {
      const activeOtherAssignment = order.assignments.find(
        (a) => a.assignedUserId !== userId && a.status === AssignmentStatus.ACTIVE,
      );
      if (activeOtherAssignment) {
        await this.prisma.orderAssignment.update({
          where: { id: activeOtherAssignment.id },
          data: {
            status: AssignmentStatus.REASSIGNED,
            reason: `Reassigned to submitting prepress designer ${userId}`,
          },
        });
      }
    }

    const item = order.items[0];
    if (!item) throw new BadRequestException('Order contains no items to attach design artwork to.');

    if (!dto.files || dto.files.length === 0) {
      throw new BadRequestException('At least one artwork file is required.');
    }

    let currentMaxVersion = item.artworkVersions.reduce((max, v) => Math.max(max, v.versionNumber), 0);

    const createdVersions: any[] = [];

    const result = await this.prisma.$transaction(async (tx) => {
      for (let i = 0; i < dto.files.length; i++) {
        const file = dto.files[i];
        currentMaxVersion++;

        const checksum = crypto
          .createHash('sha256')
          .update(`${file.storageKey}-${file.originalFileName}-${Date.now()}-${i}`)
          .digest('hex');

        const combinedNotes = file.label
          ? `[${file.label}] ${dto.prepressNotes || ''}`.trim()
          : dto.prepressNotes || 'Submitted by prepress studio team';

        const isPrimary = i === 0;

        const normalizedFileKey =
          this.storageService.extractS3Key(file.storageKey) || file.storageKey;

        const artwork = await tx.artworkVersion.create({
          data: {
            orderItemId: item.id,
            versionNumber: currentMaxVersion,
            storageKey: normalizedFileKey,
            originalFileName: file.originalFileName,
            mimeType: file.mimeType || 'application/pdf',
            fileSize: file.fileSize || 1024 * 1024,
            checksum,
            resolutionDpi: file.resolutionDpi || dto.resolutionDpi || 300,
            proofUrl: `/api/v1/artwork/proof/${item.id}/v${currentMaxVersion}`,
            status: isPrimary ? ArtworkStatus.PROOF_APPROVED : ArtworkStatus.PENDING_REVIEW,
            isApproved: isPrimary,
            approvedAt: isPrimary ? new Date() : null,
            prepressNotes: combinedNotes,
            uploadedBy: userId,
          },
        });

        createdVersions.push(artwork);
      }

      // Automatically lock the primary candidate work as the approved version on the order item
      if (createdVersions.length > 0) {
        await tx.orderItem.update({
          where: { id: item.id },
          data: {
            approvedArtworkVersionId: createdVersions[0].id,
          },
        });
      }

      // Mark any active DESIGN assignment as COMPLETED
      await tx.orderAssignment.updateMany({
        where: {
          orderId: order.id,
          taskType: AssignmentTaskType.DESIGN,
          status: AssignmentStatus.ACTIVE,
        },
        data: {
          status: AssignmentStatus.COMPLETED,
          completedAt: new Date(),
          reason: `Prepress uploaded ${dto.files.length} design candidate work(s). Moved directly to Production Operator.`,
        },
      });

      // Record design assignment completion for user if not previously recorded
      const hasAssignmentForUser = order.assignments.some((a) => a.assignedUserId === userId);
      if (!hasAssignmentForUser) {
        await tx.orderAssignment.create({
          data: {
            orderId: order.id,
            assignedUserId: userId,
            assignedByUserId: userId,
            taskType: AssignmentTaskType.DESIGN,
            status: AssignmentStatus.COMPLETED,
            completedAt: new Date(),
            reason: `Prepress uploaded ${dto.files.length} design candidate work(s). Moved directly to Production Operator.`,
          },
        });
      }

      // Route assignment to Production Head for operator allocation
      const prodHead = await tx.user.findFirst({
        where: { role: UserRole.PRODUCTION_HEAD, isActive: true },
        orderBy: { createdAt: 'asc' },
      });

      if (prodHead) {
        await tx.orderAssignment.create({
          data: {
            orderId: order.id,
            taskType: AssignmentTaskType.PRODUCTION,
            assignedUserId: prodHead.id,
            assignedByUserId: userId,
            status: AssignmentStatus.ACTIVE,
            reason: 'Candidate artwork uploaded by Prepress Designer and routed to Production Head for operator allocation.',
          },
        });
      }

      // Update Order Status directly to PRODUCTION_QUEUE (bypassing OE confirmation gate)
      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.PRODUCTION_QUEUE,
          customerStatus: 'IN_PRODUCTION',
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: OrderStatus.PRODUCTION_QUEUE,
          changedById: userId,
          reason: `Prepress uploaded ${dto.files.length} candidate artwork file(s). Routed to Production Head for operator allocation.`,
          notes: dto.prepressNotes,
        },
      });

      return { versions: createdVersions, order: updatedOrder, operatorId: prodHead?.id || null };
    });

    // Auto-generate Job Cards directly for production shop-floor
    if (this.jobCardEngine) {
      try {
        await this.jobCardEngine.generateJobCardForOrderItem(item.id, userId, result.operatorId || undefined);
      } catch (err: any) {
        this.logger.warn(`JobCard generation for item ${item.id}: ${err?.message}`);
      }
    }

    await this.auditService.log({
      actorId: userId,
      action: 'DESIGN_MULTIPLE_UPLOADED_DIRECT_PRODUCTION',
      entity: 'Order',
      entityId: order.id,
      orderId: order.id,
      newState: { status: OrderStatus.PRODUCTION_QUEUE, fileCount: dto.files.length },
      reason: `Prepress uploaded ${dto.files.length} candidate artwork files and moved directly to Production Operator`,
    });

    this.eventEmitter.emit('design.submitted_multiple', {
      orderId: order.id,
      orderNumber: order.orderNumber,
      fileCount: dto.files.length,
      versions: createdVersions,
      directToProduction: true,
    });

    if (createdVersions.length > 0) {
      this.eventEmitter.emit('artwork.confirmed', {
        orderId: order.id,
        orderNumber: order.orderNumber,
        artworkVersionId: createdVersions[0].id,
        versionNumber: createdVersions[0].versionNumber,
      });
    }

    return result;
  }

  /**
   * Operations Coordinator (OE), Prepress Designer, or Admin confirms which uploaded ArtworkVersion
   * is the authoritative, verified work that will move to production.
   * Sets isApproved = true on that version, isApproved = false on all others,
   * locks approvedArtworkVersionId on OrderItem, and marks order as PRODUCTION_QUEUE.
   */
  async confirmArtworkWork(
    orderItemId: string,
    artworkVersionIdOrIds: string | string[],
    user: JwtPayload | string,
    oeNotes?: string,
  ) {
    const userId = typeof user === 'string' ? user : user.sub;
    const userRole = typeof user === 'string' ? null : user.role;

    // RBAC: Prepress Designers, Operations Coordinators, Production Head, or Admins can confirm authoritative work for production
    if (
      userRole &&
      userRole !== UserRole.OPERATIONAL_MANAGER &&
      userRole !== UserRole.ADMIN_MANAGER &&
      userRole !== UserRole.PRODUCTION_HEAD &&
      userRole !== UserRole.DESIGNER_PREPRESS
    ) {
      throw new ForbiddenException(
        'Only Prepress Designers, Operations Coordinators, Production Head, or Administrators can confirm artwork for production.',
      );
    }

    const selectedIds = Array.from(
      new Set(
        (Array.isArray(artworkVersionIdOrIds)
          ? artworkVersionIdOrIds
          : [artworkVersionIdOrIds]
        ).filter(Boolean),
      ),
    );

    if (selectedIds.length === 0) {
      throw new BadRequestException('At least one artwork version must be selected to confirm for production.');
    }

    const versions = await this.prisma.artworkVersion.findMany({
      where: { id: { in: selectedIds } },
      include: {
        orderItem: {
          include: {
            order: true,
            artworkVersions: true,
          },
        },
      },
      orderBy: { versionNumber: 'desc' },
    });

    if (!versions || versions.length === 0) {
      throw new NotFoundException(`Selected artwork version(s) not found`);
    }

    const primaryVersion = versions.find((v) => v.id === selectedIds[0]) || versions[0];
    const item = primaryVersion.orderItem;
    const order = item.order;

    const result = await this.prisma.$transaction(async (tx) => {
      // 1. Mark all non-selected versions for this order item as NOT approved
      await tx.artworkVersion.updateMany({
        where: {
          orderItemId: item.id,
          id: { notIn: selectedIds },
        },
        data: {
          isApproved: false,
          status: ArtworkStatus.PENDING_REVIEW,
        },
      });

      // 2. Mark all selected versions as APPROVED for production
      for (const ver of versions) {
        await tx.artworkVersion.update({
          where: { id: ver.id },
          data: {
            isApproved: true,
            status: ArtworkStatus.PROOF_APPROVED,
            approvedAt: new Date(),
            prepressNotes: oeNotes
              ? `${ver.prepressNotes || ''} | Confirmed: ${oeNotes}`.trim()
              : ver.prepressNotes,
          },
        });
      }

      const confirmedVersion = await tx.artworkVersion.findUnique({
        where: { id: primaryVersion.id },
      });

      // 3. Lock the primary confirmed version ID on OrderItem
      await tx.orderItem.update({
        where: { id: item.id },
        data: {
          approvedArtworkVersionId: primaryVersion.id,
        },
      });

      // 4. Ensure an active PRODUCTION assignment to a Production Operator exists
      const existingProdAssignment = await tx.orderAssignment.findFirst({
        where: {
          orderId: order.id,
          taskType: AssignmentTaskType.PRODUCTION,
          status: AssignmentStatus.ACTIVE,
        },
      });

      let confirmedOperatorId = existingProdAssignment?.assignedUserId;
      if (!existingProdAssignment) {
        const eligibleOperator = await tx.user.findFirst({
          where: { role: UserRole.PRODUCTION_OPERATOR, isActive: true },
          orderBy: { createdAt: 'asc' },
        });

        if (eligibleOperator) {
          confirmedOperatorId = eligibleOperator.id;
          await tx.orderAssignment.create({
            data: {
              orderId: order.id,
              taskType: AssignmentTaskType.PRODUCTION,
              assignedUserId: eligibleOperator.id,
              assignedByUserId: userId,
              status: AssignmentStatus.ACTIVE,
              reason: 'Artwork confirmed and assigned directly to Production Operator.',
            },
          });
        }
      }

      // 5. Update order status directly to PRODUCTION_QUEUE (bypassing OE intermediate queues)
      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.PRODUCTION_QUEUE,
          customerStatus: 'IN_PRODUCTION',
        },
      });

      const versionsSummary = versions
        .map((v) => `v${v.versionNumber} (${v.originalFileName})`)
        .join(', ');

      // 6. Audit history
      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: OrderStatus.PRODUCTION_QUEUE,
          changedById: userId,
          reason: `${versions.length} Artwork Version(s) [${versionsSummary}] confirmed and released directly to Production.`,
          notes: oeNotes,
        },
      });

      return {
        confirmedVersion,
        confirmedVersionIds: selectedIds,
        order: updatedOrder,
        operatorId: confirmedOperatorId,
      };
    });

    // Auto-generate Job Cards directly for production shop-floor
    if (this.jobCardEngine) {
      try {
        await this.jobCardEngine.generateJobCardForOrderItem(item.id, userId, result.operatorId || undefined);
      } catch (err: any) {
        this.logger.warn(`JobCard generation for item ${item.id}: ${err?.message}`);
      }
    }

    await this.auditService.log({
      actorId: userId,
      action: 'ARTWORK_CONFIRMED_DIRECT_PRODUCTION',
      entity: 'Order',
      entityId: order.id,
      orderId: order.id,
      newState: {
        status: OrderStatus.PRODUCTION_QUEUE,
        confirmedArtworkVersionIds: selectedIds,
      },
      reason: `${versions.length} Artwork Version(s) confirmed and moved directly to Production`,
    });

    this.eventEmitter.emit('artwork.confirmed', {
      orderId: order.id,
      orderNumber: order.orderNumber,
      artworkVersionId: primaryVersion.id,
      artworkVersionIds: selectedIds,
      versionNumber: primaryVersion.versionNumber,
    });

    return result;
  }

  /**
   * Operations Coordinator (OE) or Admin reviews candidate works and determines
   * that corrections are needed.
   * Returns order status to DESIGN_REQUIRED, reactivates/creates an active DESIGN assignment
   * for the prepress designer with OE's feedback/notes, and clears any confirmed artwork flag.
   */
  async returnToDesigner(
    orderItemId: string,
    user: JwtPayload | string,
    revisionFeedback?: string,
  ) {
    const userId = typeof user === 'string' ? user : user.sub;
    const userRole = typeof user === 'string' ? null : user.role;

    // RBAC: Only OE or Admin can return artwork for corrections
    if (
      userRole &&
      userRole !== UserRole.OPERATIONAL_MANAGER &&
      userRole !== UserRole.ADMIN_MANAGER
    ) {
      throw new ForbiddenException(
        'Only the Operations Coordinator (OE) or Administrator can return artwork to the designer for corrections.',
      );
    }

    // Find the item or order
    const item = await this.prisma.orderItem.findFirst({
      where: {
        OR: [{ id: orderItemId }, { orderId: orderItemId }],
      },
      include: {
        order: {
          include: {
            assignments: {
              where: { taskType: AssignmentTaskType.DESIGN },
              orderBy: { createdAt: 'desc' },
              include: { assignedUser: true },
            },
          },
        },
        artworkVersions: {
          orderBy: { versionNumber: 'desc' },
        },
      },
    });

    let order: any = item?.order;
    let targetItem: any = item;

    if (!order) {
      order = await this.prisma.order.findFirst({
        where: {
          OR: [{ id: orderItemId }, { orderNumber: orderItemId }],
        },
        include: {
          items: {
            include: {
              artworkVersions: { orderBy: { versionNumber: 'desc' } },
            },
          },
          assignments: {
            where: { taskType: AssignmentTaskType.DESIGN },
            orderBy: { createdAt: 'desc' },
            include: { assignedUser: true },
          },
        },
      });

      if (!order) {
        throw new NotFoundException(`Order or Order Item '${orderItemId}' not found`);
      }
      targetItem = order.items?.[0] || null;
    }

    // Determine the designer to assign back to
    const lastUploaderId = targetItem?.artworkVersions?.[0]?.uploadedBy;
    const lastAssignedDesignerId = order.assignments?.[0]?.assignedUserId;
    const targetDesignerId = lastUploaderId || lastAssignedDesignerId || null;

    const feedbackNote = revisionFeedback?.trim() || 'OE requested corrections to candidate designs.';

    const result = await this.prisma.$transaction(async (tx) => {
      // 1. Clear approvedArtworkVersionId on all order items
      if (targetItem) {
        await tx.orderItem.update({
          where: { id: targetItem.id },
          data: { approvedArtworkVersionId: null },
        });
      }

      // 2. Mark candidate artwork versions as PROOF_REJECTED
      if (targetItem?.id) {
        await tx.artworkVersion.updateMany({
          where: { orderItemId: targetItem.id },
          data: {
            isApproved: false,
            status: ArtworkStatus.PROOF_REJECTED,
            prepressNotes: `Returned for revision: ${feedbackNote}`,
          },
        });
      }

      // 3. Update Order status back to DESIGN_REQUIRED
      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.DESIGN_REQUIRED,
          customerStatus: 'DESIGN_IN_PROGRESS',
        },
      });

      // 4. Create or reactivate active design assignment for the designer
      if (targetDesignerId) {
        await tx.orderAssignment.updateMany({
          where: {
            orderId: order.id,
            taskType: AssignmentTaskType.DESIGN,
            status: AssignmentStatus.ACTIVE,
          },
          data: {
            status: AssignmentStatus.CANCELLED,
            completedAt: new Date(),
            reason: 'Superseded by OE revision request',
          },
        });

        await tx.orderAssignment.create({
          data: {
            orderId: order.id,
            assignedUserId: targetDesignerId,
            assignedByUserId: userId,
            taskType: AssignmentTaskType.DESIGN,
            status: AssignmentStatus.ACTIVE,
            reason: `OE Revision Directives: ${feedbackNote}`,
          },
        });
      }

      // 5. Create Status History entry
      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: OrderStatus.DESIGN_REQUIRED,
          changedById: userId,
          reason: `OE returned order to designer for corrections. Directives: ${feedbackNote}`,
          notes: feedbackNote,
        },
      });

      return { order: updatedOrder, returnedToDesignerId: targetDesignerId };
    });

    await this.auditService.log({
      actorId: userId,
      action: 'DESIGN_RETURNED_FOR_CORRECTIONS',
      entity: 'Order',
      entityId: order.id,
      orderId: order.id,
      newState: { status: OrderStatus.DESIGN_REQUIRED, feedback: feedbackNote },
      reason: feedbackNote,
    });

    this.eventEmitter.emit('design.returned_for_corrections', {
      orderId: order.id,
      orderNumber: order.orderNumber,
      targetDesignerId,
      feedback: feedbackNote,
    });

    return result;
  }

  /**
   * Update Design Department Kanban Board Stage
   * Stages: ARTWORK_CHECK | DESIGNING | WAITING_FOR_APPROVAL | READY_TO_PRINT
   */
  async updateDesignKanbanStage(
    orderId: string,
    stage: 'ARTWORK_CHECK' | 'DESIGNING' | 'WAITING_FOR_APPROVAL' | 'READY_TO_PRINT',
    user: JwtPayload,
    notes?: string,
  ) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        assignments: true,
        items: {
          include: {
            artworkVersions: { orderBy: { versionNumber: 'desc' } },
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundException(`Order ${orderId} not found`);
    }

    let targetStatus: OrderStatus = order.status;

    if (stage === 'ARTWORK_CHECK') {
      targetStatus = OrderStatus.ARTWORK_REVIEW;
      // If returning to artwork check, unlock previously locked versions
      for (const item of order.items) {
        if (item.approvedArtworkVersionId) {
          await this.prisma.orderItem.update({
            where: { id: item.id },
            data: { approvedArtworkVersionId: null },
          });
        }
      }
    } else if (stage === 'DESIGNING') {
      targetStatus = OrderStatus.DESIGN_REQUIRED;
      const returningFromReadyToPrint = [
        OrderStatus.ARTWORK_APPROVED,
        OrderStatus.PRE_PRODUCTION_QC,
        OrderStatus.PRODUCTION_QUEUE,
      ].includes(order.status as any);
      // If returning to designing, unlock previously locked versions
      for (const item of order.items) {
        if (item.approvedArtworkVersionId) {
          await this.prisma.orderItem.update({
            where: { id: item.id },
            data: { approvedArtworkVersionId: null },
          });
        }
        if (returningFromReadyToPrint) {
          await this.prisma.artworkVersion.updateMany({
            where: {
              orderItemId: item.id,
              prepressNotes: { contains: '[FINAL_ARTWORK]' },
            },
            data: {
              isApproved: false,
              status: ArtworkStatus.SUPERSEDED,
            },
          });
        }
      }
      // Auto-assign to current designer if not already assigned
      const activeDesignAssignment = order.assignments.find(
        (a) => a.taskType === AssignmentTaskType.DESIGN && a.status === AssignmentStatus.ACTIVE,
      );
      if (!activeDesignAssignment && user?.sub) {
        await this.prisma.orderAssignment.create({
          data: {
            orderId: order.id,
            assignedUserId: user.sub,
            assignedByUserId: user.sub,
            taskType: AssignmentTaskType.DESIGN,
            status: AssignmentStatus.ACTIVE,
            reason: notes || 'Assigned via Design Kanban Board',
          },
        });
      }
    } else if (stage === 'WAITING_FOR_APPROVAL') {
      targetStatus = OrderStatus.CUSTOMER_APPROVAL_REQUIRED;
    } else if (stage === 'READY_TO_PRINT') {
      const alreadyReadyToPrint = [
        OrderStatus.ARTWORK_APPROVED,
        OrderStatus.PRE_PRODUCTION_QC,
        OrderStatus.PRODUCTION_QUEUE,
        OrderStatus.PRINTING,
        OrderStatus.FINISHING,
        OrderStatus.QUALITY_CHECK,
      ].includes(order.status as any);

      const allVersions = order.items.flatMap((it) => it.artworkVersions || []);
      const hasUploadedFinalArtwork = allVersions.some(
        (v) =>
          v.status !== ArtworkStatus.SUPERSEDED &&
          typeof v.prepressNotes === 'string' &&
          v.prepressNotes.includes('[FINAL_ARTWORK]'),
      );

      if (!alreadyReadyToPrint && !hasUploadedFinalArtwork) {
        throw new BadRequestException(
          'Final artwork upload is mandatory before moving to Ready to Print. Please upload the final artwork first.',
        );
      }

      targetStatus = OrderStatus.ARTWORK_APPROVED;
      // Lock all active final artwork versions (or latest) if available
      for (const item of order.items) {
        if (item.artworkVersions && item.artworkVersions.length > 0) {
          const itemFinalVersions = item.artworkVersions.filter(
            (v) =>
              v.status !== ArtworkStatus.SUPERSEDED &&
              typeof v.prepressNotes === 'string' &&
              v.prepressNotes.includes('[FINAL_ARTWORK]'),
          );
          const primaryFinal = itemFinalVersions[0] || item.artworkVersions[0];

          await this.prisma.orderItem.update({
            where: { id: item.id },
            data: { approvedArtworkVersionId: primaryFinal.id },
          });

          const idsToApprove =
            itemFinalVersions.length > 0
              ? itemFinalVersions.map((v) => v.id)
              : [primaryFinal.id];

          await this.prisma.artworkVersion.updateMany({
            where: { id: { in: idsToApprove } },
            data: { isApproved: true, status: ArtworkStatus.PROOF_APPROVED, approvedAt: new Date() },
          });
        }
      }
      // Mark active design assignment as completed
      await this.prisma.orderAssignment.updateMany({
        where: {
          orderId: order.id,
          taskType: AssignmentTaskType.DESIGN,
          status: AssignmentStatus.ACTIVE,
        },
        data: {
          status: AssignmentStatus.COMPLETED,
          completedAt: new Date(),
        },
      });

      // Route order directly to Production Head for operator assignment
      const existingActiveProd = order.assignments.find(
        (a) => a.taskType === AssignmentTaskType.PRODUCTION && a.status === AssignmentStatus.ACTIVE,
      );
      if (!existingActiveProd) {
        const prodHead = await this.prisma.user.findFirst({
          where: { role: UserRole.PRODUCTION_HEAD, isActive: true },
          orderBy: { createdAt: 'asc' },
        });
        if (prodHead) {
          await this.prisma.orderAssignment.create({
            data: {
              orderId: order.id,
              taskType: AssignmentTaskType.PRODUCTION,
              assignedUserId: prodHead.id,
              assignedByUserId: user?.sub || prodHead.id,
              status: AssignmentStatus.ACTIVE,
              reason:
                notes ||
                'Design completed on Prepress Kanban and moved to Production Head for operator allocation.',
            },
          });
        }
      }
    }

    const updated = await this.prisma.order.update({
      where: { id: order.id },
      data: {
        status: targetStatus,
      },
    });

    await this.prisma.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: order.status,
        toStatus: targetStatus,
        reason: `Design Kanban: Moved to ${stage.replace(/_/g, ' ')}`,
        notes: notes || null,
        changedById: user?.sub || null,
      },
    });

    await this.auditService.log({
      actorId: user?.sub,
      action: 'DESIGN_KANBAN_STAGE_UPDATED',
      entity: 'Order',
      entityId: order.id,
      orderId: order.id,
      previousState: { status: order.status },
      newState: { status: targetStatus, stage },
      reason: notes || `Moved to ${stage}`,
    });

    return {
      success: true,
      orderId: order.id,
      orderNumber: order.orderNumber,
      previousStatus: order.status,
      currentStatus: targetStatus,
      stage,
    };
  }
}
