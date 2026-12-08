import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { S3StorageService } from './s3-storage.service';
import { JwtPayload, UserRole } from '../../common/types/roles';

const STAFF_ROLES: ReadonlySet<string> = new Set([
  UserRole.ADMIN_MANAGER,
  UserRole.OPERATIONAL_MANAGER,
  UserRole.SALES_OFFICE,
  UserRole.DESIGNER_PREPRESS,
  UserRole.PRE_PRODUCTION_QC,
  UserRole.PRODUCTION_HEAD,
  UserRole.PRODUCTION_OPERATOR,
  UserRole.FINAL_QC_INSPECTOR,
  UserRole.PACKING_OPERATOR,
  UserRole.DISPATCH_LOGISTICS,
  UserRole.ACCOUNTS,
]);

@Injectable()
export class StorageAccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly s3Storage: S3StorageService,
  ) {}

  isStaffRole(role?: string | null): boolean {
    return Boolean(role && STAFF_ROLES.has(role));
  }

  /**
   * Authorizes read access to any S3 object key.
   * - Public prefixes (products/, categories/, branding/) are open for storefront delivery.
   * - Private prefixes require authenticated staff OR verified customer ownership.
   */
  async authorizeReadAccess(user: JwtPayload | undefined, rawKey: string): Promise<string> {
    const key = this.s3Storage.normalizeAndValidateKey(rawKey);

    if (this.s3Storage.isPublicKey(key)) {
      return key;
    }

    if (!user || !user.sub) {
      throw new ForbiddenException('Authentication is required to access private files.');
    }

    if (this.isStaffRole(user.role)) {
      return key;
    }

    // Customer ownership validation (prevents cross-customer file access)
    const customerId = await this.resolveCustomerId(user);
    const stableUrl = this.s3Storage.buildStableMediaUrl(key);
    const keyVariants = [key, stableUrl];

    // 1. Check ArtworkVersion ownership (uploaded by user OR attached to customer's order)
    const ownedArtwork = await this.prisma.artworkVersion.findFirst({
      where: {
        OR: [
          { storageKey: { in: keyVariants } },
          { proofUrl: { in: keyVariants } },
        ],
        AND: [
          {
            OR: [
              { uploadedBy: user.sub },
              ...(customerId
                ? [{ orderItem: { order: { customerId } } }]
                : []),
            ],
          },
        ],
      },
      select: { id: true },
    });

    if (ownedArtwork) {
      return key;
    }

    // 2. Check customer's OrderItem JSON specifications (reference images, multi-slot artworks, variants)
    if (customerId) {
      const customerOrderItems = await this.prisma.orderItem.findMany({
        where: { order: { customerId } },
        select: { specifications: true },
        take: 250,
      });

      const foundInSpecs = customerOrderItems.some((item) => {
        if (!item.specifications) return false;
        try {
          return JSON.stringify(item.specifications).includes(key);
        } catch {
          return false;
        }
      });

      if (foundInSpecs) {
        return key;
      }

      // 3. Check invoices if accessing invoices/ prefix
      if (key.startsWith('invoices/')) {
        const ownedInvoice = await this.prisma.invoice.findFirst({
          where: {
            order: { customerId },
            pdfUrl: { in: keyVariants },
          },
          select: { id: true },
        });
        if (ownedInvoice) {
          return key;
        }
      }
    }

    // 4. Pre-checkout cart uploads: verify S3 object metadata uploaderid === user.sub
    try {
      const meta = await this.s3Storage.getMetadata(key);
      if (meta.metadata?.uploaderid && meta.metadata.uploaderid === user.sub) {
        return key;
      }
    } catch (err) {
      if (err instanceof NotFoundException) {
        throw err;
      }
      // Do not leak storage internals on forbidden checks
    }

    throw new ForbiddenException('You do not have permission to access this file.');
  }

  private async resolveCustomerId(user: JwtPayload): Promise<string | null> {
    if (user.customerId) {
      return user.customerId;
    }
    const customer = await this.prisma.customer.findUnique({
      where: { userId: user.sub },
      select: { id: true },
    });
    return customer?.id || null;
  }
}
