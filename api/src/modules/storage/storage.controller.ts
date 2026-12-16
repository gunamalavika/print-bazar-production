import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ExecutionContext,
  ForbiddenException,
  Get,
  Injectable,
  NotFoundException,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { JwtAuthGuard, RolesGuard } from '../../common/guards/auth.guard';
import { CurrentUser, Public, Roles } from '../../common/decorators/auth.decorator';
import { JwtPayload, UserRole } from '../../common/types/roles';
import {
  ALL_S3_FOLDERS,
  PUBLIC_S3_FOLDERS,
  S3StorageFolder,
  S3StorageService,
} from './s3-storage.service';
import { StorageAccessService } from './storage-access.service';
import { UploadValidationProfile } from './multer-temp.config';

const MAX_DIRECT_UPLOAD_BYTES = 100 * 1024 * 1024; // 100 MB

@Injectable()
class PrivateMediaAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly s3Storage: S3StorageService) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<Request>();
    const exp = typeof req.query?.exp === 'string' ? req.query.exp : undefined;
    const sig = typeof req.query?.sig === 'string' ? req.query.sig : undefined;
    if (exp && sig) {
      const marker = '/private/';
      const rawPath = req.path || req.originalUrl?.split('?')[0] || '';
      const idx = rawPath.indexOf(marker);
      if (idx !== -1) {
        try {
          const rawKey = decodeURIComponent(rawPath.slice(idx + marker.length));
          const download = req.query?.download === '1' || req.query?.download === 'true';
          const inline = !download;
          const filename = typeof req.query?.filename === 'string' ? req.query.filename : undefined;
          if (this.s3Storage.verifyLocalSignedUrl(rawKey, exp, sig, inline, filename)) {
            (req as any).__localSignedMediaKey = this.s3Storage.normalizeAndValidateKey(rawKey);
            return true;
          }
        } catch {
          // Fall through to JWT authentication
        }
      }
    }
    return super.canActivate(context);
  }
}

@ApiTags('storage')
@Controller('storage')
export class StorageController {
  constructor(
    private readonly s3Storage: S3StorageService,
    private readonly storageAccess: StorageAccessService,
  ) {}

  /**
   * Controlled public media delivery endpoint for storefront assets ONLY
   * (products/, categories/, branding/). Private prefixes are strictly forbidden.
   */
  @Public()
  @Get('public/*')
  @ApiOperation({ summary: 'Stream public storefront media from private S3 bucket' })
  async servePublicMedia(
    @Req() req: Request,
    @Res() res: Response,
    @Query('download') download?: string,
    @Query('filename') filename?: string,
  ) {
    const rawKey = this.extractWildcardKey(req, '/public/');
    const key = this.s3Storage.normalizeAndValidateKey(rawKey);

    if (!this.s3Storage.isPublicKey(key)) {
      throw new ForbiddenException('Access to private storage prefix via public endpoint is forbidden.');
    }

    const obj = await this.s3Storage.getObjectStream(key);

    if (obj.eTag && req.headers['if-none-match'] === obj.eTag) {
      obj.stream.destroy();
      return res.status(304).end();
    }

    res.setHeader('Content-Type', obj.contentType || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (key.toLowerCase().endsWith('.svg') || (obj.contentType || '').toLowerCase().includes('svg')) {
      res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'; style-src 'unsafe-inline'");
    }

    if (obj.contentLength !== undefined) {
      res.setHeader('Content-Length', String(obj.contentLength));
    }
    if (obj.eTag) {
      res.setHeader('ETag', obj.eTag);
    }
    if (obj.lastModified) {
      res.setHeader('Last-Modified', obj.lastModified.toUTCString());
    }
    if (download === '1' || download === 'true') {
      const safeName = this.sanitizeDispositionFilename(filename || obj.metadata?.originalfilename || key.split('/').pop());
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    }

    res.on('close', () => {
      if (!obj.stream.destroyed) {
        obj.stream.destroy();
      }
    });

    obj.stream.on('error', () => {
      if (!res.headersSent) {
        res.status(502).json({ message: 'Failed to stream file from storage' });
      } else {
        res.end();
      }
    });

    obj.stream.pipe(res);
  }

  /**
   * Authorized private media streaming / signed-URL endpoint.
   * Requires valid JWT + staff role or verified customer ownership.
   */
  @ApiBearerAuth()
  @Public()
  @UseGuards(PrivateMediaAuthGuard, RolesGuard)
  @Get('private/*')
  @ApiOperation({ summary: 'Stream authorized private file from S3 or return signed URL JSON' })
  async servePrivateMedia(
    @Req() req: Request,
    @Res() res: Response,
    @CurrentUser() user: JwtPayload,
    @Query('download') download?: string,
    @Query('filename') filename?: string,
    @Query('mode') mode?: string,
  ) {
    const signedKey = (req as any).__localSignedMediaKey as string | undefined;
    const key = signedKey
      ? signedKey
      : await this.storageAccess.authorizeReadAccess(user, this.extractWildcardKey(req, '/private/'));

    if (mode === 'json') {
      const exists = await this.s3Storage.exists(key);
      if (!exists) {
        return res.status(404).json({ message: 'File not found in storage' });
      }
      const signed = await this.s3Storage.getPresignedGetUrl(key, {
        downloadFileName: download === '1' || download === 'true' ? filename || key.split('/').pop() : undefined,
        inline: !(download === '1' || download === 'true'),
      });
      return res.json(signed);
    }

    const obj = await this.s3Storage.getObjectStream(key);

    res.setHeader('Content-Type', obj.contentType || 'application/octet-stream');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (key.toLowerCase().endsWith('.svg') || (obj.contentType || '').toLowerCase().includes('svg')) {
      const safeSvgName = this.sanitizeDispositionFilename(filename || obj.metadata?.originalfilename || key.split('/').pop());
      res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'");
      res.setHeader('Content-Disposition', `attachment; filename="${safeSvgName}"`);
    }

    if (obj.contentLength !== undefined) {
      res.setHeader('Content-Length', String(obj.contentLength));
    }
    if (download === '1' || download === 'true') {
      const safeName = this.sanitizeDispositionFilename(filename || obj.metadata?.originalfilename || key.split('/').pop());
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    }

    res.on('close', () => {
      if (!obj.stream.destroyed) {
        obj.stream.destroy();
      }
    });

    obj.stream.on('error', () => {
      if (!res.headersSent) {
        res.status(502).json({ message: 'Failed to stream file from storage' });
      } else {
        res.end();
      }
    });

    obj.stream.pipe(res);
  }

  /**
   * Generate a short-lived presigned GET URL after verifying authentication & ownership.
   */
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Post('signed-url')
  @ApiOperation({ summary: 'Generate short-lived presigned GET URL for an authorized file' })
  async createSignedReadUrl(
    @Body()
    body: {
      storageKey: string;
      download?: boolean;
      filename?: string;
      expiresIn?: number;
    },
    @CurrentUser() user: JwtPayload,
  ) {
    if (!body?.storageKey) {
      throw new BadRequestException('storageKey is required');
    }

    const extracted = this.s3Storage.extractS3Key(body.storageKey) || body.storageKey;
    const key = await this.storageAccess.authorizeReadAccess(user, extracted);

    const exists = await this.s3Storage.exists(key);
    if (!exists) {
      throw new NotFoundException('File does not exist in S3 storage');
    }

    return this.s3Storage.getPresignedGetUrl(key, {
      expiresIn: body.expiresIn,
      downloadFileName: body.download ? body.filename || key.split('/').pop() : undefined,
      inline: !body.download,
    });
  }

  /**
   * Generate an authorized presigned PUT URL for direct browser-to-S3 uploads.
   */
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Post('presign-upload')
  @ApiOperation({ summary: 'Generate presigned PUT URL for authorized direct S3 upload' })
  async createPresignedUpload(
    @Body()
    body: {
      folder: S3StorageFolder;
      originalFileName: string;
      contentType: string;
      fileSize?: number;
      expiresIn?: number;
    },
    @CurrentUser() user: JwtPayload,
  ) {
    if (!body?.folder || !ALL_S3_FOLDERS.has(body.folder)) {
      throw new BadRequestException('Valid S3 storage folder is required');
    }
    if (!body.originalFileName || !body.contentType) {
      throw new BadRequestException('originalFileName and contentType are required');
    }
    if (body.fileSize !== undefined && (body.fileSize <= 0 || body.fileSize > MAX_DIRECT_UPLOAD_BYTES)) {
      throw new BadRequestException('File size exceeds maximum permitted limit of 100 MB');
    }

    // Customers may only upload into customer-artworks or design-files (reference images)
    const isStaff = this.storageAccess.isStaffRole(user?.role);
    if (!isStaff && body.folder !== 'customer-artworks' && body.folder !== 'design-files') {
      throw new ForbiddenException(`Role "${user?.role}" cannot upload directly into "${body.folder}"`);
    }

    const profile: UploadValidationProfile = PUBLIC_S3_FOLDERS.has(body.folder)
      ? 'media'
      : body.folder === 'customer-artworks' || body.folder === 'production-files'
      ? 'artwork'
      : 'reference';

    return this.s3Storage.getPresignedPutUrl(
      body.folder,
      body.originalFileName,
      body.contentType,
      {
        expiresIn: body.expiresIn,
        validationProfile: profile,
        metadata: { uploaderid: user.sub },
      },
    );
  }

  /**
   * Server-side verification check after a direct presigned PUT upload completes.
   */
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Post('verify-upload')
  @ApiOperation({ summary: 'Verify that a direct S3 upload completed and return stable reference' })
  async verifyUpload(
    @Body('storageKey') rawKey: string,
    @CurrentUser() user: JwtPayload,
  ) {
    const key = await this.storageAccess.authorizeReadAccess(user, rawKey);
    const meta = await this.s3Storage.getMetadata(key);
    return {
      exists: true,
      storageKey: key,
      fileUrl: this.s3Storage.buildStableMediaUrl(key),
      contentType: meta.contentType,
      contentLength: meta.contentLength,
      eTag: meta.eTag,
    };
  }

  /**
   * Administrative deletion endpoint for managed S3 objects.
   */
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN_MANAGER, UserRole.OPERATIONAL_MANAGER)
  @Delete('object')
  @ApiOperation({ summary: 'Delete an object from AWS S3 (Admin / Operational Manager only)' })
  async deleteObject(
    @Query('storageKey') queryKey?: string,
    @Body('storageKey') bodyKey?: string,
  ) {
    const rawKey = queryKey || bodyKey;
    if (!rawKey) {
      throw new BadRequestException('storageKey is required');
    }
    const key = this.s3Storage.extractS3Key(rawKey) || this.s3Storage.normalizeAndValidateKey(rawKey);
    await this.s3Storage.deleteObject(key);
    return { deleted: true, storageKey: key };
  }

  private extractWildcardKey(req: Request, marker: string): string {
    const paramWildcard = (req.params as any)?.[0];
    if (typeof paramWildcard === 'string' && paramWildcard.trim()) {
      return decodeURIComponent(paramWildcard);
    }
    const idx = req.path.indexOf(marker);
    if (idx !== -1) {
      return decodeURIComponent(req.path.slice(idx + marker.length));
    }
    throw new BadRequestException('Missing storage object key.');
  }

  private sanitizeDispositionFilename(name?: string): string {
    const clean = (name || 'download').replace(/[^a-zA-Z0-9._ -]/g, '_').trim();
    return clean.slice(0, 180) || 'download';
  }
}
