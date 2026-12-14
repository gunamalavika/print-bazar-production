import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { S3StorageService } from '../../storage/s3-storage.service';
import { DeveloperOrdersService } from './developer-orders.service';
import { AuthenticatedDeveloperContext } from '../security/developer-decorators';
import { DeveloperPresignUploadDto, DeveloperCompleteUploadDto } from '../dto/developer-v11.dto';
import { extractImageDimensions } from '../../../common/utils/image-dimensions.util';

const ALLOWED_ARTWORK_MIME_TYPES = new Set([
  'application/pdf',
  'application/postscript',
  'image/png',
  'image/jpeg',
  'image/tiff',
  'image/vnd.adobe.photoshop',
  'image/webp',
]);

const ALLOWED_REFERENCE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);

export function detectMagicMimeType(header: Buffer): { mimeType: string | null; isDangerous: boolean; reason?: string } {
  if (!header || header.length < 4) {
    return { mimeType: null, isDangerous: true, reason: 'File is empty or truncated.' };
  }

  // Explicitly detect dangerous script/executable/HTML/SVG payloads
  const asciiPrefix = header.subarray(0, Math.min(256, header.length)).toString('utf8').trimStart().toLowerCase();
  if (
    asciiPrefix.startsWith('<!doctype') ||
    asciiPrefix.startsWith('<html') ||
    asciiPrefix.startsWith('<svg') ||
    asciiPrefix.startsWith('<script') ||
    asciiPrefix.startsWith('<?php') ||
    asciiPrefix.startsWith('#!') ||
    (header[0] === 0x4d && header[1] === 0x5a) || // PE/EXE MZ
    (header[0] === 0x7f && header[1] === 0x45 && header[2] === 0x4c && header[3] === 0x46) // ELF
  ) {
    return { mimeType: null, isDangerous: true, reason: 'Executable, HTML, SVG, or script content is strictly prohibited.' };
  }

  // PDF: %PDF-
  if (header[0] === 0x25 && header[1] === 0x50 && header[2] === 0x44 && header[3] === 0x46 && header[4] === 0x2d) {
    return { mimeType: 'application/pdf', isDangerous: false };
  }
  // PostScript / AI EPS: %!PS
  if (header[0] === 0x25 && header[1] === 0x21 && header[2] === 0x50 && header[3] === 0x53) {
    return { mimeType: 'application/postscript', isDangerous: false };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    header.length >= 8 &&
    header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47 &&
    header[4] === 0x0d && header[5] === 0x0a && header[6] === 0x1a && header[7] === 0x0a
  ) {
    return { mimeType: 'image/png', isDangerous: false };
  }
  // JPEG: FF D8 FF
  if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
    return { mimeType: 'image/jpeg', isDangerous: false };
  }
  // TIFF: II*\0 or MM\0*
  if (
    (header[0] === 0x49 && header[1] === 0x49 && header[2] === 0x2a && header[3] === 0x00) ||
    (header[0] === 0x4d && header[1] === 0x4d && header[2] === 0x00 && header[3] === 0x2a)
  ) {
    return { mimeType: 'image/tiff', isDangerous: false };
  }
  // PSD: 8BPS
  if (header[0] === 0x38 && header[1] === 0x42 && header[2] === 0x50 && header[3] === 0x53) {
    return { mimeType: 'image/vnd.adobe.photoshop', isDangerous: false };
  }
  // WebP: RIFF....WEBP
  if (
    header.length >= 12 &&
    header.subarray(0, 4).toString('ascii') === 'RIFF' &&
    header.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', isDangerous: false };
  }

  return { mimeType: null, isDangerous: true, reason: 'Unrecognized or unsupported binary file signature.' };
}

@Injectable()
export class DeveloperArtworkService {
  private readonly logger = new Logger(DeveloperArtworkService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly s3Storage: S3StorageService,
    private readonly developerOrdersService: DeveloperOrdersService,
  ) {}

  async presignUpload(
    customerToken: string | undefined,
    dto: DeveloperPresignUploadDto,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    const { customerId } = await this.developerOrdersService.resolveVerifiedCustomerSession(customerToken, devCtx);
    const purpose = dto.purpose || 'ARTWORK';

    let product: any = null;
    if (dto.productId) {
      product = await this.prisma.product.findFirst({
        where: {
          isActive: true,
          status: 'PUBLISHED',
          OR: [{ id: dto.productId }, { slug: dto.productId }, { sku: dto.productId }],
        },
        select: {
          id: true,
          maxArtworkFileSizeMb: true,
          artworkFileFormats: true,
          minimumArtworkMegapixels: true,
        },
      });
      if (!product) {
        throw new NotFoundException(`Published product '${dto.productId}' not found.`);
      }
    }

    const maxBytes =
      purpose === 'REFERENCE'
        ? 50 * 1024 * 1024
        : Math.min(100, Number(product?.maxArtworkFileSizeMb || 100)) * 1024 * 1024;

    if (dto.fileSize > maxBytes) {
      throw new BadRequestException(
        `File size exceeds maximum permitted limit of ${Math.round(maxBytes / (1024 * 1024))} MB.`,
      );
    }

    const allowedSet = purpose === 'REFERENCE' ? ALLOWED_REFERENCE_MIME_TYPES : ALLOWED_ARTWORK_MIME_TYPES;
    const cleanContentType = dto.contentType.trim().toLowerCase();
    if (!allowedSet.has(cleanContentType)) {
      throw new BadRequestException(
        `Content-Type '${dto.contentType}' is not permitted for ${purpose} uploads.`,
      );
    }

    const folder = purpose === 'REFERENCE' ? 'design-files' : 'customer-artworks';
    const presigned = await this.s3Storage.getPresignedPutUrl(folder, dto.originalFileName, cleanContentType, {
      expiresIn: 900,
      validationProfile: purpose === 'REFERENCE' ? 'reference' : 'artwork',
      metadata: {
        applicationid: devCtx.applicationId,
        customerid: customerId,
        quarantine: 'true',
      },
    });

    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2h quarantine window before cleanup
    const asset = await this.prisma.developerUploadAsset.create({
      data: {
        applicationId: devCtx.applicationId,
        customerId,
        productId: product?.id || null,
        purpose,
        slotKey: dto.slotKey?.trim() || null,
        storageKey: presigned.storageKey,
        originalFileName: dto.originalFileName.trim(),
        declaredMimeType: cleanContentType,
        fileSize: dto.fileSize,
        status: 'QUARANTINED',
        qualityStatus: 'PENDING',
        expiresAt,
      },
    });

    return {
      uploadId: asset.id,
      status: asset.status,
      purpose: asset.purpose,
      slotKey: asset.slotKey,
      uploadUrl: presigned.uploadUrl,
      method: 'PUT',
      requiredHeaders: {
        'Content-Type': cleanContentType,
      },
      expiresInSeconds: 900,
      quarantineExpiresAt: expiresAt.toISOString(),
      nextStep: `After uploading binary content via PUT, call POST /api/v1/developer/artwork/uploads/${asset.id}/complete to run magic-byte and quality verification.`,
    };
  }

  async completeUpload(
    uploadId: string,
    customerToken: string | undefined,
    dto: DeveloperCompleteUploadDto,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    const { customerId } = await this.developerOrdersService.resolveVerifiedCustomerSession(customerToken, devCtx);
    const asset = await this.prisma.developerUploadAsset.findUnique({ where: { id: uploadId } });

    if (!asset) {
      throw new NotFoundException(`Upload '${uploadId}' not found.`);
    }
    if (asset.applicationId !== devCtx.applicationId || asset.customerId !== customerId) {
      throw new ForbiddenException({
        code: 'UPLOAD_OWNERSHIP_DENIED',
        message: 'You are not authorized to verify this upload.',
      });
    }
    if (asset.expiresAt.getTime() <= Date.now() && asset.status === 'QUARANTINED') {
      await this.prisma.developerUploadAsset.update({
        where: { id: asset.id },
        data: { status: 'EXPIRED', rejectionReason: 'Upload verification window expired.' },
      });
      throw new BadRequestException({
        code: 'UPLOAD_EXPIRED',
        message: 'Upload URL and quarantine window have expired. Request a new presigned upload.',
      });
    }
    if (asset.status === 'VERIFIED' || asset.status === 'ATTACHED') {
      return this.sanitizeUploadAsset(asset);
    }

    // 1. Verify S3 object exists and inspect actual stored size & binary header bytes
    const meta = await this.s3Storage.getMetadata(asset.storageKey).catch(() => null);
    if (!meta) {
      throw new BadRequestException({
        code: 'UPLOAD_NOT_FOUND_IN_STORAGE',
        message: 'Uploaded object was not found in private S3 storage. Complete the PUT upload first.',
      });
    }

    const actualSize = Number(meta.contentLength || 0);
    const maxBytes = asset.purpose === 'REFERENCE' ? 50 * 1024 * 1024 : 100 * 1024 * 1024;
    if (actualSize <= 0 || actualSize > maxBytes) {
      await this.rejectAndPurgeUpload(asset.id, asset.storageKey, 'Actual uploaded file size is invalid or exceeds limit.');
      throw new BadRequestException({
        code: 'INVALID_FILE_SIZE',
        message: 'Uploaded file is empty or exceeds maximum permitted size.',
      });
    }

    // 2. Read initial header bytes from S3 stream to validate magic bytes & image dimensions
    const obj = await this.s3Storage.getObjectStream(asset.storageKey);
    const headerBuf = await this.readStreamPrefix(obj.stream, 65536);

    const magic = detectMagicMimeType(headerBuf);
    const allowedSet = asset.purpose === 'REFERENCE' ? ALLOWED_REFERENCE_MIME_TYPES : ALLOWED_ARTWORK_MIME_TYPES;

    if (magic.isDangerous || !magic.mimeType || !allowedSet.has(magic.mimeType)) {
      const reason = magic.reason || `Detected file content (${magic.mimeType || 'unknown'}) is not allowed.`;
      await this.rejectAndPurgeUpload(asset.id, asset.storageKey, reason);
      throw new BadRequestException({
        code: 'MALICIOUS_OR_INVALID_FILE_CONTENT',
        message: `File rejected during quarantine inspection: ${reason}`,
      });
    }

    // 3. Extract image dimensions & check product megapixel threshold
    let requiredMegapixels = 1.0;
    let qualityVerification = true;
    if (asset.productId) {
      const prod = await this.prisma.product.findUnique({
        where: { id: asset.productId },
        select: { artworkQualityVerification: true, minimumArtworkMegapixels: true },
      });
      if (prod) {
        qualityVerification = prod.artworkQualityVerification;
        if (prod.minimumArtworkMegapixels !== null && prod.minimumArtworkMegapixels !== undefined) {
          requiredMegapixels = Number(prod.minimumArtworkMegapixels);
        }
      }
    }

    const dims = extractImageDimensions(headerBuf);
    const widthPixels = dims?.width ?? null;
    const heightPixels = dims?.height ?? null;
    const actualMegapixels = dims?.megapixels ?? null;

    let qualityStatus = 'PASSED';
    let warningMessage: string | null = null;
    if (asset.purpose === 'ARTWORK' && qualityVerification && actualMegapixels !== null && actualMegapixels < requiredMegapixels) {
      qualityStatus = 'WARNING';
      warningMessage = `Detected resolution (${actualMegapixels} MP) is below recommended minimum (${requiredMegapixels} MP).`;
    }

    const updated = await this.prisma.developerUploadAsset.update({
      where: { id: asset.id },
      data: {
        detectedMimeType: magic.mimeType,
        fileSize: actualSize,
        widthPixels,
        heightPixels,
        actualMegapixels,
        qualityStatus,
        status: 'VERIFIED',
        rejectionReason: null,
      },
    });

    return {
      ...this.sanitizeUploadAsset(updated),
      requiredMegapixels,
      warningAccepted: Boolean(dto?.warningAccepted),
      warningMessage,
    };
  }

  async getUploadDownloadUrl(
    uploadId: string,
    customerToken: string | undefined,
    devCtx: AuthenticatedDeveloperContext,
  ) {
    const { customerId } = await this.developerOrdersService.resolveVerifiedCustomerSession(customerToken, devCtx);
    const asset = await this.prisma.developerUploadAsset.findUnique({ where: { id: uploadId } });

    if (!asset) throw new NotFoundException(`Upload '${uploadId}' not found.`);
    if (asset.applicationId !== devCtx.applicationId || asset.customerId !== customerId) {
      throw new ForbiddenException({
        code: 'UPLOAD_OWNERSHIP_DENIED',
        message: 'You are not authorized to access this file.',
      });
    }
    if (asset.status !== 'VERIFIED' && asset.status !== 'ATTACHED') {
      throw new BadRequestException({
        code: 'UPLOAD_NOT_VERIFIED',
        message: `File cannot be downloaded while status is ${asset.status}.`,
      });
    }

    const signed = await this.s3Storage.getPresignedGetUrl(asset.storageKey, {
      expiresIn: 300,
      downloadFileName: asset.originalFileName,
      inline: false,
    });

    return {
      uploadId: asset.id,
      originalFileName: asset.originalFileName,
      detectedMimeType: asset.detectedMimeType,
      downloadUrl: signed.url,
      expiresInSeconds: 300,
    };
  }

  /**
   * Internal helper used by Cart & Order services to guarantee only VERIFIED, customer-owned uploads enter production.
   */
  async resolveVerifiedUploadsForCustomer(
    uploadIds: string[],
    applicationId: string,
    customerId: string,
    expectedPurpose?: 'ARTWORK' | 'REFERENCE',
  ) {
    const uniqueIds = Array.from(new Set(uploadIds.filter(Boolean)));
    if (uniqueIds.length === 0) return [];

    const assets = await this.prisma.developerUploadAsset.findMany({
      where: { id: { in: uniqueIds } },
    });

    if (assets.length !== uniqueIds.length) {
      throw new BadRequestException({
        code: 'UPLOAD_NOT_FOUND',
        message: 'One or more referenced artwork upload IDs do not exist.',
      });
    }

    for (const a of assets) {
      if (a.applicationId !== applicationId || a.customerId !== customerId) {
        throw new ForbiddenException({
          code: 'UPLOAD_OWNERSHIP_DENIED',
          message: `Upload '${a.id}' does not belong to the verified customer.`,
        });
      }
      if (a.status !== 'VERIFIED' && a.status !== 'ATTACHED') {
        throw new BadRequestException({
          code: 'UNVERIFIED_UPLOAD_BLOCKED',
          message: `Upload '${a.id}' is '${a.status}' and cannot enter production until verified.`,
        });
      }
      if (expectedPurpose && a.purpose !== expectedPurpose) {
        throw new BadRequestException(`Upload '${a.id}' has purpose '${a.purpose}', expected '${expectedPurpose}'.`);
      }
    }

    return assets;
  }

  async cleanupExpiredUploads() {
    const now = new Date();
    const expired = await this.prisma.developerUploadAsset.findMany({
      where: {
        status: { in: ['QUARANTINED', 'REJECTED', 'EXPIRED'] },
        expiresAt: { lt: now },
      },
      take: 100,
    });

    for (const item of expired) {
      await this.s3Storage.deleteObject(item.storageKey).catch(() => {});
    }

    const res = await this.prisma.developerUploadAsset.deleteMany({
      where: { id: { in: expired.map((e) => e.id) } },
    });

    return { deletedExpiredUploads: res.count };
  }

  private async rejectAndPurgeUpload(id: string, storageKey: string, reason: string) {
    await this.prisma.developerUploadAsset.update({
      where: { id },
      data: { status: 'REJECTED', qualityStatus: 'REJECTED', rejectionReason: reason },
    });
    await this.s3Storage.deleteObject(storageKey).catch((err) => {
      this.logger.warn(`Failed to delete rejected quarantined S3 object ${storageKey}: ${err?.message}`);
    });
  }

  private async readStreamPrefix(stream: NodeJS.ReadableStream, maxBytes: number): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      let total = 0;
      const done = () => {
        if ((stream as any).destroy) (stream as any).destroy();
        resolve(Buffer.concat(chunks, Math.min(total, maxBytes)));
      };
      stream.on('data', (chunk: Buffer) => {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        chunks.push(buf);
        total += buf.length;
        if (total >= maxBytes) {
          stream.removeAllListeners('data');
          done();
        }
      });
      stream.on('end', done);
      stream.on('error', reject);
    });
  }

  private sanitizeUploadAsset(asset: any) {
    return {
      uploadId: asset.id,
      purpose: asset.purpose,
      slotKey: asset.slotKey || null,
      productId: asset.productId || null,
      originalFileName: asset.originalFileName,
      detectedMimeType: asset.detectedMimeType || null,
      fileSize: asset.fileSize,
      widthPixels: asset.widthPixels ?? null,
      heightPixels: asset.heightPixels ?? null,
      actualMegapixels: asset.actualMegapixels ?? null,
      qualityStatus: asset.qualityStatus,
      status: asset.status,
      createdAt: asset.createdAt ? new Date(asset.createdAt).toISOString() : null,
    };
  }
}
