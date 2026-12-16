import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { Readable } from 'stream';
import { safeUnlinkTempFile, cleanupStaleTempUploads, UploadValidationProfile, validateUploadFileType } from './multer-temp.config';

export type S3StorageFolder =
  | 'products'
  | 'categories'
  | 'customer-artworks'
  | 'design-files'
  | 'production-files'
  | 'invoices'
  | 'payment-proofs'
  | 'branding'
  | 'temporary';

export const PUBLIC_S3_FOLDERS: ReadonlySet<S3StorageFolder> = new Set([
  'products',
  'categories',
  'branding',
]);

export const PRIVATE_S3_FOLDERS: ReadonlySet<S3StorageFolder> = new Set([
  'customer-artworks',
  'design-files',
  'production-files',
  'invoices',
  'payment-proofs',
  'temporary',
]);

export const ALL_S3_FOLDERS: ReadonlySet<string> = new Set([
  ...PUBLIC_S3_FOLDERS,
  ...PRIVATE_S3_FOLDERS,
]);

export interface UploadResult {
  fileUrl: string;
  storageKey: string;
  contentType: string;
  size: number;
  originalFileName: string;
}

export interface UploadOptions {
  contentDisposition?: string;
  metadata?: Record<string, string>;
  validationProfile?: UploadValidationProfile;
  maxFileSizeBytes?: number;
}

export interface ObjectMetadataResult {
  storageKey: string;
  contentType?: string;
  contentLength?: number;
  eTag?: string;
  lastModified?: Date;
  contentDisposition?: string;
  metadata?: Record<string, string>;
}

export interface ObjectStreamResult extends ObjectMetadataResult {
  stream: Readable;
}

export interface PresignedUrlResult {
  url: string;
  storageKey: string;
  expiresIn: number;
}

export interface PresignedUploadResult {
  uploadUrl: string;
  storageKey: string;
  fileUrl: string;
  contentType: string;
  expiresIn: number;
}

const MULTIPART_THRESHOLD_BYTES = 5 * 1024 * 1024; // 5 MB
const MULTIPART_PART_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const MULTIPART_QUEUE_SIZE = 2; // Bounded memory footprint (~10 MB) for 2 GB EC2
const DEFAULT_SIGNED_URL_EXPIRY_SECONDS = 900; // 15 minutes
const MIN_SIGNED_URL_EXPIRY_SECONDS = 60;
const MAX_SIGNED_URL_EXPIRY_SECONDS = 86400; // 24 hours
const DEFAULT_MAX_CONCURRENT_UPLOADS = 4;

@Injectable()
export class S3StorageService implements OnModuleInit {
  private readonly logger = new Logger(S3StorageService.name);
  private readonly s3Client: S3Client;
  private readonly region: string;
  private readonly bucket: string;
  private readonly defaultSignedUrlExpiry: number;
  private readonly maxConcurrentUploads: number;
  private readonly isLocalFallback: boolean;
  private readonly localUploadsRoot: string;
  private readonly localSigningSecret: string;
  private activeUploads = 0;
  private readonly uploadWaitQueue: Array<() => void> = [];

  constructor() {
    const nodeEnv = (process.env.NODE_ENV || 'development').trim().toLowerCase();
    const rawProvider = (process.env.STORAGE_PROVIDER || '').trim().toLowerCase();
    if (rawProvider && rawProvider !== 's3') {
      throw new Error(
        `Unsupported STORAGE_PROVIDER="${process.env.STORAGE_PROVIDER}". Only "s3" is permitted in PRINT BAZZAR 2.0.`,
      );
    }

    const region = (process.env.AWS_REGION || '').trim();
    const bucket = (process.env.AWS_S3_BUCKET || '').trim();
    this.isLocalFallback =
      nodeEnv === 'development' && rawProvider !== 's3' && !region && !bucket;
    this.localUploadsRoot = require('path').resolve(process.cwd(), 'uploads');
    this.localSigningSecret =
      (process.env.JWT_SECRET || process.env.SESSION_SECRET || '').trim() ||
      crypto.randomBytes(32).toString('hex');

    if (!this.isLocalFallback) {
      if (!region) {
        throw new Error(
          'Missing required environment variable AWS_REGION for S3 storage.',
        );
      }
      if (!bucket) {
        throw new Error(
          'Missing required environment variable AWS_S3_BUCKET for S3 storage.',
        );
      }
    }

    const rawExpiry = process.env.AWS_S3_SIGNED_URL_EXPIRY;
    let parsedExpiry = DEFAULT_SIGNED_URL_EXPIRY_SECONDS;
    if (rawExpiry !== undefined && rawExpiry.trim() !== '') {
      const num = Number(rawExpiry);
      if (!Number.isFinite(num) || !Number.isInteger(num) || num < MIN_SIGNED_URL_EXPIRY_SECONDS || num > MAX_SIGNED_URL_EXPIRY_SECONDS) {
        throw new Error(
          `Invalid AWS_S3_SIGNED_URL_EXPIRY="${rawExpiry}". Must be an integer between ${MIN_SIGNED_URL_EXPIRY_SECONDS} and ${MAX_SIGNED_URL_EXPIRY_SECONDS} seconds.`,
        );
      }
      parsedExpiry = num;
    }

    const rawConcurrency = process.env.AWS_S3_MAX_CONCURRENT_UPLOADS;
    const parsedConcurrency = rawConcurrency ? Number(rawConcurrency) : DEFAULT_MAX_CONCURRENT_UPLOADS;
    this.maxConcurrentUploads =
      Number.isInteger(parsedConcurrency) && parsedConcurrency >= 1 && parsedConcurrency <= 16
        ? parsedConcurrency
        : DEFAULT_MAX_CONCURRENT_UPLOADS;

    this.region = region || 'local';
    this.bucket = bucket || 'local-uploads';
    this.defaultSignedUrlExpiry = parsedExpiry;

    // Use AWS SDK default credential provider chain (automatically uses EC2 IAM role in production)
    this.s3Client = this.isLocalFallback
      ? (null as unknown as S3Client)
      : new S3Client({
          region: this.region,
          maxAttempts: 3,
        });
  }

  onModuleInit(): void {
    if (this.isLocalFallback) {
      require('fs').mkdirSync(this.localUploadsRoot, { recursive: true });
      this.logger.warn(
        `Local disk fallback storage initialized for development (dir=${this.localUploadsRoot}).`,
      );
    } else {
      this.logger.log(
        `AWS S3 Storage initialized (bucket=${this.bucket}, region=${this.region}, signedUrlExpiry=${this.defaultSignedUrlExpiry}s, auth=default-credential-chain)`,
      );
    }
    void cleanupStaleTempUploads().catch(() => {});
  }

  getBucketName(): string {
    return this.bucket;
  }

  getRegion(): string {
    return this.region;
  }

  getDefaultSignedUrlExpiry(): number {
    return this.defaultSignedUrlExpiry;
  }

  /**
   * Concurrency guard to protect 2 GB EC2 RAM & network bandwidth under burst uploads.
   */
  private resolveLocalFilePath(rawKey: string): string {
    const cleanKey = this.normalizeAndValidateKey(rawKey);
    const resolved = path.resolve(this.localUploadsRoot, cleanKey);
    if (!resolved.startsWith(this.localUploadsRoot + path.sep)) {
      throw new BadRequestException('Unsafe local storage path.');
    }
    return resolved;
  }

  private async acquireUploadSlot(): Promise<void> {
    if (this.activeUploads < this.maxConcurrentUploads) {
      this.activeUploads++;
      return;
    }
    await new Promise<void>((resolve) => {
      this.uploadWaitQueue.push(resolve);
    });
    this.activeUploads++;
  }

  private releaseUploadSlot(): void {
    this.activeUploads = Math.max(0, this.activeUploads - 1);
    const next = this.uploadWaitQueue.shift();
    if (next) {
      next();
    }
  }

  /**
   * Generate a unique, collision-resistant S3 object key.
   * Never uses raw user filenames directly as S3 keys.
   */
  generateObjectKey(folder: S3StorageFolder, originalFileName: string): string {
    if (!ALL_S3_FOLDERS.has(folder)) {
      throw new BadRequestException(`Invalid storage folder: "${folder}"`);
    }

    const rawExt = path.extname(originalFileName || '').toLowerCase();
    const safeExt = /^[.][a-z0-9]{1,10}$/.test(rawExt) ? rawExt : '';
    const now = new Date();
    const year = now.getUTCFullYear();
    const month = String(now.getUTCMonth() + 1).padStart(2, '0');
    const uuid = crypto.randomUUID();

    return `${folder}/${year}/${month}/${uuid}${safeExt}`;
  }

  /**
   * Validate and normalize an S3 object key, blocking path traversal and invalid prefixes.
   */
  normalizeAndValidateKey(rawKey: string): string {
    if (!rawKey || typeof rawKey !== 'string') {
      throw new BadRequestException('Invalid storage key.');
    }

    const decoded = rawKey.trim().replace(/^\/+/, '');
    if (
      !decoded ||
      decoded.length > 1024 ||
      decoded.includes('\0') ||
      decoded.includes('\\') ||
      decoded.includes('..') ||
      /[\r\n\t]/.test(decoded) ||
      decoded.includes('//')
    ) {
      throw new BadRequestException('Invalid or unsafe storage key.');
    }

    const prefix = decoded.split('/')[0];
    if (!ALL_S3_FOLDERS.has(prefix)) {
      throw new BadRequestException(`Unrecognized storage prefix "${prefix}".`);
    }

    return decoded;
  }

  isPublicKey(storageKey: string): boolean {
    try {
      const clean = this.normalizeAndValidateKey(storageKey);
      const prefix = clean.split('/')[0] as S3StorageFolder;
      return PUBLIC_S3_FOLDERS.has(prefix);
    } catch {
      return false;
    }
  }

  isPrivateKey(storageKey: string): boolean {
    try {
      const clean = this.normalizeAndValidateKey(storageKey);
      const prefix = clean.split('/')[0] as S3StorageFolder;
      return PRIVATE_S3_FOLDERS.has(prefix);
    } catch {
      return false;
    }
  }

  /**
   * Build a stable, non-expiring application-managed media reference suitable for DB storage.
   */
  buildStableMediaUrl(storageKey: string): string {
    const clean = this.normalizeAndValidateKey(storageKey);
    if (this.isPublicKey(clean)) {
      return `/api/v1/storage/public/${clean}`;
    }
    return `/api/v1/storage/private/${clean}`;
  }

  /**
   * Extract a normalized S3 key from either a raw S3 key or an application-managed /api/v1/storage/* URL.
   * Returns null if the reference is an external URL or legacy non-S3 path.
   */
  extractS3Key(reference?: string | null): string | null {
    if (!reference || typeof reference !== 'string') return null;
    let value = reference.trim();
    if (!value) return null;

    // Strip query string / hash if present
    value = value.split('?')[0].split('#')[0];

    // If full URL pointing to our backend storage endpoints, strip origin
    if (/^https?:\/\//i.test(value)) {
      try {
        const parsed = new URL(value);
        value = parsed.pathname;
      } catch {
        return null;
      }
    }

    if (value.startsWith('/api/v1/storage/public/')) {
      value = value.slice('/api/v1/storage/public/'.length);
    } else if (value.startsWith('/api/v1/storage/private/')) {
      value = value.slice('/api/v1/storage/private/'.length);
    } else if (value.startsWith('/storage/public/')) {
      value = value.slice('/storage/public/'.length);
    } else if (value.startsWith('/storage/private/')) {
      value = value.slice('/storage/private/'.length);
    } else if (value.startsWith('/')) {
      return null;
    }

    try {
      const decoded = decodeURIComponent(value);
      return this.normalizeAndValidateKey(decoded);
    } catch {
      return null;
    }
  }

  /**
   * Sanitize filename for HTTP Content-Disposition header & S3 object metadata.
   */
  private sanitizeHeaderFilename(fileName?: string): string {
    const base = path.basename(fileName || 'file');
    const clean = base.replace(/[^a-zA-Z0-9._ -]/g, '_').trim();
    return clean.slice(0, 180) || 'file';
  }

  private sanitizeMetadata(metadata?: Record<string, string>): Record<string, string> | undefined {
    if (!metadata) return undefined;
    const sanitized: Record<string, string> = {};
    for (const [k, v] of Object.entries(metadata)) {
      if (v === undefined || v === null) continue;
      const cleanKey = k.toLowerCase().replace(/[^a-z0-9_-]/g, '');
      const cleanVal = String(v).replace(/[^\x20-\x7E]/g, '').slice(0, 256);
      if (cleanKey && cleanVal) {
        sanitized[cleanKey] = cleanVal;
      }
    }
    return Object.keys(sanitized).length > 0 ? sanitized : undefined;
  }

  private normalizeExpiry(expiresIn?: number): number {
    if (expiresIn === undefined || expiresIn === null) {
      return this.defaultSignedUrlExpiry;
    }
    if (!Number.isFinite(expiresIn) || expiresIn < MIN_SIGNED_URL_EXPIRY_SECONDS) {
      return MIN_SIGNED_URL_EXPIRY_SECONDS;
    }
    if (expiresIn > MAX_SIGNED_URL_EXPIRY_SECONDS) {
      return MAX_SIGNED_URL_EXPIRY_SECONDS;
    }
    return Math.floor(expiresIn);
  }

  private mapAwsError(err: any, operation: string, key?: string): never {
    const name = err?.name || '';
    const code = err?.Code || err?.code || '';
    const httpStatus = err?.$metadata?.httpStatusCode;

    if (name === 'NotFound' || name === 'NoSuchKey' || code === 'NoSuchKey' || httpStatus === 404) {
      throw new NotFoundException(
        key ? `Requested file "${key}" was not found in storage.` : 'Requested file was not found in storage.',
      );
    }

    if (name === 'AccessDenied' || code === 'AccessDenied' || httpStatus === 403) {
      this.logger.error(`AWS S3 AccessDenied during ${operation} (${key || this.bucket}): ${err?.message}`);
      throw new ForbiddenException('Storage access denied by AWS IAM policy.');
    }

    if (
      code === 'ENOTFOUND' ||
      code === 'ECONNREFUSED' ||
      code === 'ETIMEDOUT' ||
      code === 'ECONNRESET' ||
      name === 'TimeoutError' ||
      name === 'NetworkingError'
    ) {
      this.logger.error(`AWS S3 network error during ${operation} (${key || this.bucket}): ${err?.message}`);
      throw new ServiceUnavailableException('Storage service temporarily unavailable. Please retry.');
    }

    this.logger.error(`AWS S3 error during ${operation} (${key || this.bucket}): ${err?.message}`, err?.stack);
    throw new InternalServerErrorException(`Storage operation failed (${operation}).`);
  }

  /**
   * Upload a Multer file (streamed from temp disk file or buffer) to private AWS S3.
   * Always deletes any temporary disk file on both success and failure.
   */
  async uploadFile(
    file: Express.Multer.File,
    folder: S3StorageFolder,
    options?: UploadOptions,
  ): Promise<UploadResult> {
    if (!file) {
      throw new BadRequestException('File is required for upload.');
    }

    const tempPath = file.path || null;

    try {
      if (options?.validationProfile) {
        validateUploadFileType(file.originalname, file.mimetype, options.validationProfile);
      }

      if (options?.maxFileSizeBytes && file.size > options.maxFileSizeBytes) {
        throw new BadRequestException(
          `File size (${file.size} bytes) exceeds allowed limit of ${options.maxFileSizeBytes} bytes.`,
        );
      }

      const contentType = file.mimetype || 'application/octet-stream';
      const metadata = this.sanitizeMetadata({
        originalfilename: this.sanitizeHeaderFilename(file.originalname),
        ...(options?.metadata || {}),
      });

      if (tempPath && fs.existsSync(tempPath)) {
        const stat = await fs.promises.stat(tempPath);
        const stream = fs.createReadStream(tempPath);
        // Guard against unhandled stream errors if upload aborts or rejects before open
        stream.on('error', () => {});
        try {
          return await this.uploadStream(
            stream,
            folder,
            file.originalname,
            contentType,
            stat.size,
            { ...options, metadata },
          );
        } finally {
          if (!stream.destroyed) {
            stream.destroy();
          }
        }
      }

      if (file.buffer) {
        return await this.uploadBuffer(
          file.buffer,
          folder,
          file.originalname,
          contentType,
          { ...options, metadata },
        );
      }

      throw new BadRequestException('Uploaded file has no readable stream or buffer.');
    } finally {
      await safeUnlinkTempFile(tempPath);
    }
  }

  /**
   * Upload an in-memory Buffer to private AWS S3.
   * Automatically uses multipart upload for buffers larger than 5 MB.
   */
  async uploadBuffer(
    buffer: Buffer,
    folder: S3StorageFolder,
    originalFileName: string,
    contentType: string,
    options?: UploadOptions,
  ): Promise<UploadResult> {
    if (!buffer || !Buffer.isBuffer(buffer) || buffer.length === 0) {
      throw new BadRequestException('Non-empty file buffer is required.');
    }

    if (options?.validationProfile) {
      validateUploadFileType(originalFileName, contentType, options.validationProfile);
    }

    if (options?.maxFileSizeBytes && buffer.length > options.maxFileSizeBytes) {
      throw new BadRequestException(
        `File size (${buffer.length} bytes) exceeds allowed limit of ${options.maxFileSizeBytes} bytes.`,
      );
    }

    const storageKey = this.generateObjectKey(folder, originalFileName);
    const resolvedContentType = contentType || 'application/octet-stream';
    const safeMetadata = this.sanitizeMetadata({
      originalfilename: this.sanitizeHeaderFilename(originalFileName),
      ...(options?.metadata || {}),
    });

    await this.acquireUploadSlot();
    try {
      if (this.isLocalFallback) {
        const localPath = this.resolveLocalFilePath(storageKey);
        await fs.promises.mkdir(path.dirname(localPath), { recursive: true });
        await fs.promises.writeFile(localPath, buffer);
        return {
          storageKey,
          fileUrl: this.buildStableMediaUrl(storageKey),
          contentType: resolvedContentType,
          size: buffer.length,
          originalFileName,
        };
      }

      if (buffer.length > MULTIPART_THRESHOLD_BYTES) {
        const multipart = new Upload({
          client: this.s3Client,
          params: {
            Bucket: this.bucket,
            Key: storageKey,
            Body: buffer,
            ContentType: resolvedContentType,
            ...(options?.contentDisposition ? { ContentDisposition: options.contentDisposition } : {}),
            ...(safeMetadata ? { Metadata: safeMetadata } : {}),
          },
          partSize: MULTIPART_PART_SIZE_BYTES,
          queueSize: MULTIPART_QUEUE_SIZE,
          leavePartsOnError: false,
        });
        await multipart.done();
      } else {
        await this.s3Client.send(
          new PutObjectCommand({
            Bucket: this.bucket,
            Key: storageKey,
            Body: buffer,
            ContentType: resolvedContentType,
            ContentLength: buffer.length,
            ...(options?.contentDisposition ? { ContentDisposition: options.contentDisposition } : {}),
            ...(safeMetadata ? { Metadata: safeMetadata } : {}),
          }),
        );
      }

      return {
        storageKey,
        fileUrl: this.buildStableMediaUrl(storageKey),
        contentType: resolvedContentType,
        size: buffer.length,
        originalFileName,
      };
    } catch (err) {
      this.mapAwsError(err, 'uploadBuffer', storageKey);
    } finally {
      this.releaseUploadSlot();
    }
  }

  /**
   * Stream a Readable directly into private AWS S3 using multipart upload
   * (bounded memory footprint for 2 GB EC2 instances).
   */
  async uploadStream(
    stream: Readable,
    folder: S3StorageFolder,
    originalFileName: string,
    contentType: string,
    contentLength?: number,
    options?: UploadOptions,
  ): Promise<UploadResult> {
    if (!stream) {
      throw new BadRequestException('Readable stream is required.');
    }

    if (options?.validationProfile) {
      validateUploadFileType(originalFileName, contentType, options.validationProfile);
    }

    if (options?.maxFileSizeBytes && contentLength !== undefined && contentLength > options.maxFileSizeBytes) {
      throw new BadRequestException(
        `File size (${contentLength} bytes) exceeds allowed limit of ${options.maxFileSizeBytes} bytes.`,
      );
    }

    const storageKey = this.generateObjectKey(folder, originalFileName);
    const resolvedContentType = contentType || 'application/octet-stream';
    const safeMetadata = this.sanitizeMetadata({
      originalfilename: this.sanitizeHeaderFilename(originalFileName),
      ...(options?.metadata || {}),
    });

    await this.acquireUploadSlot();
    try {
      if (this.isLocalFallback) {
        const localPath = this.resolveLocalFilePath(storageKey);
        await fs.promises.mkdir(path.dirname(localPath), { recursive: true });
        let writtenBytes = 0;
        await new Promise<void>((resolve, reject) => {
          const writeStream = fs.createWriteStream(localPath);
          stream.on('data', (chunk) => {
            writtenBytes += Buffer.isBuffer(chunk) ? chunk.length : Buffer.byteLength(String(chunk));
          });
          stream.on('error', reject);
          writeStream.on('error', reject);
          writeStream.on('finish', resolve);
          stream.pipe(writeStream);
        });
        return {
          storageKey,
          fileUrl: this.buildStableMediaUrl(storageKey),
          contentType: resolvedContentType,
          size: contentLength ?? writtenBytes,
          originalFileName,
        };
      }

      const multipart = new Upload({
        client: this.s3Client,
        params: {
          Bucket: this.bucket,
          Key: storageKey,
          Body: stream,
          ContentType: resolvedContentType,
          ...(options?.contentDisposition ? { ContentDisposition: options.contentDisposition } : {}),
          ...(safeMetadata ? { Metadata: safeMetadata } : {}),
        },
        partSize: MULTIPART_PART_SIZE_BYTES,
        queueSize: MULTIPART_QUEUE_SIZE,
        leavePartsOnError: false,
      });

      await multipart.done();

      return {
        storageKey,
        fileUrl: this.buildStableMediaUrl(storageKey),
        contentType: resolvedContentType,
        size: contentLength ?? 0,
        originalFileName,
      };
    } catch (err) {
      stream.destroy();
      this.mapAwsError(err, 'uploadStream', storageKey);
    } finally {
      this.releaseUploadSlot();
    }
  }

  /**
   * Retrieve a streaming object from S3 for memory-efficient proxying/downloads.
   */
  async getObjectStream(rawKey: string): Promise<ObjectStreamResult> {
    const key = this.normalizeAndValidateKey(rawKey);
    if (this.isLocalFallback) {
      const localPath = this.resolveLocalFilePath(key);
      if (!fs.existsSync(localPath)) {
        throw new NotFoundException(`Requested file "${key}" was not found in storage.`);
      }
      const stat = await fs.promises.stat(localPath);
      const ext = path.extname(localPath).toLowerCase();
      const mimeMap: Record<string, string> = {
        '.json': 'application/json',
        '.pdf': 'application/pdf',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.webp': 'image/webp',
        '.svg': 'image/svg+xml',
      };
      return {
        storageKey: key,
        stream: fs.createReadStream(localPath),
        contentType: mimeMap[ext] || 'application/octet-stream',
        contentLength: stat.size,
        lastModified: stat.mtime,
      };
    }

    try {
      const response = await this.s3Client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: key,
        }),
      );

      if (!response.Body) {
        throw new NotFoundException(`Empty object body for "${key}".`);
      }

      const stream =
        response.Body instanceof Readable
          ? response.Body
          : Readable.from(response.Body as AsyncIterable<Uint8Array>);

      return {
        storageKey: key,
        stream,
        contentType: response.ContentType || 'application/octet-stream',
        contentLength: response.ContentLength,
        eTag: response.ETag,
        lastModified: response.LastModified,
        contentDisposition: response.ContentDisposition,
        metadata: response.Metadata,
      };
    } catch (err) {
      if (err instanceof NotFoundException) throw err;
      this.mapAwsError(err, 'getObjectStream', key);
    }
  }

  /**
   * Download an S3 object into a Buffer (use only for small files).
   */
  async downloadBuffer(rawKey: string): Promise<Buffer> {
    const { stream } = await this.getObjectStream(rawKey);
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }

  /**
   * Check whether an S3 object exists without downloading its payload.
   */
  async exists(rawKey: string): Promise<boolean> {
    const key = this.normalizeAndValidateKey(rawKey);
    if (this.isLocalFallback) {
      return fs.existsSync(this.resolveLocalFilePath(key));
    }
    try {
      await this.s3Client.send(
        new HeadObjectCommand({
          Bucket: this.bucket,
          Key: key,
        }),
      );
      return true;
    } catch (err: any) {
      const name = err?.name || '';
      const status = err?.$metadata?.httpStatusCode;
      if (name === 'NotFound' || name === 'NoSuchKey' || status === 404) {
        return false;
      }
      this.mapAwsError(err, 'exists', key);
    }
  }

  /**
   * Fetch object metadata via S3 HeadObject.
   */
  async getMetadata(rawKey: string): Promise<ObjectMetadataResult> {
    const key = this.normalizeAndValidateKey(rawKey);
    if (this.isLocalFallback) {
      const localPath = this.resolveLocalFilePath(key);
      if (!fs.existsSync(localPath)) {
        throw new NotFoundException(`Requested file "${key}" was not found in storage.`);
      }
      const stat = await fs.promises.stat(localPath);
      return {
        storageKey: key,
        contentLength: stat.size,
        lastModified: stat.mtime,
      };
    }
    try {
      const response = await this.s3Client.send(
        new HeadObjectCommand({
          Bucket: this.bucket,
          Key: key,
        }),
      );
      return {
        storageKey: key,
        contentType: response.ContentType,
        contentLength: response.ContentLength,
        eTag: response.ETag,
        lastModified: response.LastModified,
        contentDisposition: response.ContentDisposition,
        metadata: response.Metadata,
      };
    } catch (err) {
      this.mapAwsError(err, 'getMetadata', key);
    }
  }

  /**
   * Delete a single object from S3 (accepts raw key or stable media URL).
   */
  async deleteObject(rawKeyOrUrl: string): Promise<void> {
    const key = this.extractS3Key(rawKeyOrUrl) || this.normalizeAndValidateKey(rawKeyOrUrl);
    if (this.isLocalFallback) {
      await fs.promises.rm(this.resolveLocalFilePath(key), { force: true });
      return;
    }
    try {
      await this.s3Client.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: key,
        }),
      );
    } catch (err) {
      this.mapAwsError(err, 'deleteObject', key);
    }
  }

  /**
   * Safely delete an S3 object if the provided reference is a managed S3 key/URL.
   * Silently skips non-S3 external URLs; logs warning on non-fatal S3 deletion errors.
   */
  async deleteIfManagedS3Reference(rawKeyOrUrl?: string | null): Promise<boolean> {
    const key = this.extractS3Key(rawKeyOrUrl);
    if (!key) return false;
    try {
      await this.deleteObject(key);
      return true;
    } catch (err: any) {
      this.logger.warn(`Non-fatal S3 cleanup failure for key "${key}": ${err?.message || err}`);
      return false;
    }
  }

  /**
   * Batch delete up to thousands of S3 objects in chunks of 1000.
   */
  async deleteObjects(rawKeys: string[]): Promise<void> {
    const normalized = Array.from(
      new Set(
        rawKeys
          .map((k) => this.extractS3Key(k))
          .filter((k): k is string => Boolean(k)),
      ),
    );
    if (normalized.length === 0) return;

    if (this.isLocalFallback) {
      for (const k of normalized) {
        await fs.promises.rm(this.resolveLocalFilePath(k), { force: true });
      }
      return;
    }

    const batchSize = 1000;
    for (let i = 0; i < normalized.length; i += batchSize) {
      const batch = normalized.slice(i, i + batchSize);
      try {
        await this.s3Client.send(
          new DeleteObjectsCommand({
            Bucket: this.bucket,
            Delete: {
              Objects: batch.map((Key) => ({ Key })),
              Quiet: true,
            },
          }),
        );
      } catch (err) {
        this.mapAwsError(err, 'deleteObjects');
      }
    }
  }

  private signLocalUrl(
    key: string,
    exp: number,
    inline?: boolean,
    downloadFileName?: string,
  ): string {
    const safeName = downloadFileName ? this.sanitizeHeaderFilename(downloadFileName) : '';
    const payload = `${key}|${exp}|${inline ? '1' : '0'}|${safeName}`;
    return crypto.createHmac('sha256', this.localSigningSecret).update(payload).digest('hex');
  }

  verifyLocalSignedUrl(
    rawKey: string,
    expStr?: string,
    sig?: string,
    inline?: boolean,
    downloadFileName?: string,
  ): boolean {
    if (!this.isLocalFallback || !expStr || !sig) return false;
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || !Number.isInteger(exp)) return false;
    const nowSec = Math.floor(Date.now() / 1000);
    if (exp < nowSec) return false;

    let key: string;
    try {
      key = this.normalizeAndValidateKey(rawKey);
    } catch {
      return false;
    }

    const expected = this.signLocalUrl(key, exp, inline, downloadFileName);
    const expectedBuf = Buffer.from(expected, 'utf8');
    const actualBuf = Buffer.from(sig, 'utf8');
    if (expectedBuf.length !== actualBuf.length) return false;
    return crypto.timingSafeEqual(expectedBuf, actualBuf);
  }

  /**
   * Generate a short-lived presigned GET URL for controlled access to a private S3 object.
   */
  async getPresignedGetUrl(
    rawKey: string,
    options?: {
      expiresIn?: number;
      downloadFileName?: string;
      inline?: boolean;
    },
  ): Promise<PresignedUrlResult> {
    const key = this.normalizeAndValidateKey(rawKey);
    const expiresIn = this.normalizeExpiry(options?.expiresIn);
    if (this.isLocalFallback) {
      const exp = Math.floor(Date.now() / 1000) + expiresIn;
      const inline = options?.inline ?? !options?.downloadFileName;
      const safeName = options?.downloadFileName
        ? this.sanitizeHeaderFilename(options.downloadFileName)
        : undefined;
      const sig = this.signLocalUrl(key, exp, inline, safeName);
      const params = new URLSearchParams({
        exp: String(exp),
        sig,
      });
      if (!inline) {
        params.set('download', '1');
      }
      if (safeName) {
        params.set('filename', safeName);
      }
      return {
        url: `${this.buildStableMediaUrl(key)}?${params.toString()}`,
        storageKey: key,
        expiresIn,
      };
    }

    let responseContentDisposition: string | undefined;
    if (options?.downloadFileName) {
      const safeName = this.sanitizeHeaderFilename(options.downloadFileName);
      const dispositionType = options.inline ? 'inline' : 'attachment';
      responseContentDisposition = `${dispositionType}; filename="${safeName}"`;
    } else if (options?.inline) {
      responseContentDisposition = 'inline';
    }

    try {
      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ...(responseContentDisposition
          ? { ResponseContentDisposition: responseContentDisposition }
          : {}),
      });
      const url = await getSignedUrl(this.s3Client, command, { expiresIn });
      return { url, storageKey: key, expiresIn };
    } catch (err) {
      this.mapAwsError(err, 'getPresignedGetUrl', key);
    }
  }

  /**
   * Generate a short-lived presigned PUT URL for authorized direct browser-to-S3 uploads.
   */
  async getPresignedPutUrl(
    folder: S3StorageFolder,
    originalFileName: string,
    contentType: string,
    options?: {
      expiresIn?: number;
      validationProfile?: UploadValidationProfile;
      metadata?: Record<string, string>;
    },
  ): Promise<PresignedUploadResult> {
    if (options?.validationProfile) {
      validateUploadFileType(originalFileName, contentType, options.validationProfile);
    }

    const storageKey = this.generateObjectKey(folder, originalFileName);
    const expiresIn = this.normalizeExpiry(options?.expiresIn);
    const resolvedContentType = contentType || 'application/octet-stream';
    const safeMetadata = this.sanitizeMetadata({
      originalfilename: this.sanitizeHeaderFilename(originalFileName),
      ...(options?.metadata || {}),
    });

    try {
      const command = new PutObjectCommand({
        Bucket: this.bucket,
        Key: storageKey,
        ContentType: resolvedContentType,
        ...(safeMetadata ? { Metadata: safeMetadata } : {}),
      });
      const uploadUrl = await getSignedUrl(this.s3Client, command, { expiresIn });
      return {
        uploadUrl,
        storageKey,
        fileUrl: this.buildStableMediaUrl(storageKey),
        contentType: resolvedContentType,
        expiresIn,
      };
    } catch (err) {
      this.mapAwsError(err, 'getPresignedPutUrl', storageKey);
    }
  }

  /**
   * Dynamically resolve a stored DB reference for an already-authorized API response:
   * - Private S3 keys/URLs -> short-lived presigned GET URL
   * - Public S3 keys/URLs -> stable /api/v1/storage/public/<key> URL
   * - External/legacy URLs -> returned unchanged
   */
  async resolveAuthorizedFileUrl(
    reference?: string | null,
    options?: { expiresIn?: number; downloadFileName?: string; inline?: boolean },
  ): Promise<string | null> {
    if (!reference || !reference.trim()) return null;
    const key = this.extractS3Key(reference);
    if (!key) {
      return reference.trim();
    }
    if (this.isPublicKey(key)) {
      return this.buildStableMediaUrl(key);
    }
    const signed = await this.getPresignedGetUrl(key, options);
    return signed.url;
  }

  /**
   * Persist a small JSON document at an exact normalized S3 key (e.g. branding/site-settings.json).
   */
  async putJsonObject(rawKey: string, payload: unknown): Promise<void> {
    const key = this.normalizeAndValidateKey(rawKey);
    const body = Buffer.from(JSON.stringify(payload, null, 2), 'utf-8');
    if (this.isLocalFallback) {
      const localPath = this.resolveLocalFilePath(key);
      await fs.promises.mkdir(path.dirname(localPath), { recursive: true });
      await fs.promises.writeFile(localPath, body);
      return;
    }
    try {
      await this.s3Client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: body,
          ContentType: 'application/json',
          ContentLength: body.length,
        }),
      );
    } catch (err) {
      this.mapAwsError(err, 'putJsonObject', key);
    }
  }

  /**
   * Read and parse a JSON document from S3; returns null when the object does not exist.
   */
  async getJsonObject<T>(rawKey: string): Promise<T | null> {
    const key = this.normalizeAndValidateKey(rawKey);
    try {
      const obj = await this.getObjectStream(key);
      const chunks: Buffer[] = [];
      for await (const chunk of obj.stream) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      const raw = Buffer.concat(chunks).toString('utf-8');
      return JSON.parse(raw) as T;
    } catch (err: any) {
      if (err instanceof NotFoundException) {
        return null;
      }
      this.mapAwsError(err, 'getJsonObject', key);
    }
  }

  /**
   * Validates legacy `/uploads/...` URLs against AWS S3 before emitting URLs:
   * - Static Next.js public paths (`/images/...`, `/brand-logo...`, `/logo...`, `/favicon...`) pass through unchanged.
   * - Valid managed S3 URLs/keys pass through cleanly.
   * - Legacy `/uploads/<rest>` paths are promoted to `/api/v1/storage/...` ONLY when the matching object
   *   actually exists in S3; missing legacy files return `null` so invalid S3 URLs are never generated.
   */
  async resolveLegacyUploadReference(
    rawUrl?: string | null,
    fallbackFolder: S3StorageFolder = 'products',
  ): Promise<string | null> {
    if (!rawUrl || !rawUrl.trim()) return null;
    const trimmed = rawUrl.trim();

    if (
      trimmed.startsWith('/images/') ||
      trimmed.startsWith('/brand-logo') ||
      trimmed.startsWith('/logo') ||
      trimmed.startsWith('/favicon')
    ) {
      return trimmed;
    }

    const directKey = this.extractS3Key(trimmed);
    if (directKey) {
      return this.buildStableMediaUrl(directKey);
    }

    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }

    if (trimmed.startsWith('/uploads/') || trimmed.startsWith('uploads/')) {
      const relative = trimmed.replace(/^\/?uploads\/+/, '');
      const candidates = [relative];
      if (!relative.includes('/')) {
        candidates.push(`${fallbackFolder}/${relative}`);
      }
      for (const candidate of candidates) {
        try {
          const normalized = this.normalizeAndValidateKey(candidate);
          if (await this.exists(normalized)) {
            return this.buildStableMediaUrl(normalized);
          }
        } catch {
          // Ignore invalid candidate keys or unreachable local S3 checks
        }
      }
      return null;
    }

    return trimmed;
  }
}
