import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { Readable } from 'stream';
import { S3StorageService } from './s3-storage.service';

const mockSend = jest.fn();
const mockUploadDone = jest.fn();
const mockGetSignedUrl = jest.fn();

jest.mock('@aws-sdk/client-s3', () => {
  const actual = jest.requireActual('@aws-sdk/client-s3');
  return {
    ...actual,
    S3Client: jest.fn().mockImplementation(() => ({
      send: mockSend,
    })),
  };
});

jest.mock('@aws-sdk/lib-storage', () => ({
  Upload: jest.fn().mockImplementation(() => ({
    done: mockUploadDone,
  })),
}));

jest.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: (...args: any[]) => mockGetSignedUrl(...args),
}));

describe('S3StorageService', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = {
      ...originalEnv,
      STORAGE_PROVIDER: 's3',
      AWS_REGION: 'ap-south-1',
      AWS_S3_BUCKET: 'printbazar-production-storage',
      AWS_S3_SIGNED_URL_EXPIRY: '900',
    };
    delete process.env.AWS_ACCESS_KEY_ID;
    delete process.env.AWS_SECRET_ACCESS_KEY;
    mockSend.mockResolvedValue({});
    mockUploadDone.mockResolvedValue({});
    mockGetSignedUrl.mockResolvedValue(
      'https://printbazar-production-storage.s3.ap-south-1.amazonaws.com/signed-url?X-Amz-Expires=900',
    );
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('Startup & Configuration Validation', () => {
    it('initializes with IAM default credential chain without static AWS access keys', () => {
      const service = new S3StorageService();
      expect(service.getRegion()).toBe('ap-south-1');
      expect(service.getBucketName()).toBe('printbazar-production-storage');
      expect(service.getDefaultSignedUrlExpiry()).toBe(900);
    });

    it('throws clear error when AWS_REGION is missing', () => {
      delete process.env.AWS_REGION;
      expect(() => new S3StorageService()).toThrow(/AWS_REGION/);
    });

    it('throws clear error when AWS_S3_BUCKET is missing', () => {
      delete process.env.AWS_S3_BUCKET;
      expect(() => new S3StorageService()).toThrow(/AWS_S3_BUCKET/);
    });

    it('rejects legacy STORAGE_PROVIDER values (local or supabase)', () => {
      process.env.STORAGE_PROVIDER = 'supabase';
      expect(() => new S3StorageService()).toThrow(/STORAGE_PROVIDER/);

      process.env.STORAGE_PROVIDER = 'local';
      expect(() => new S3StorageService()).toThrow(/STORAGE_PROVIDER/);
    });

    it('rejects invalid AWS_S3_SIGNED_URL_EXPIRY values', () => {
      process.env.AWS_S3_SIGNED_URL_EXPIRY = 'not-a-number';
      expect(() => new S3StorageService()).toThrow(/AWS_S3_SIGNED_URL_EXPIRY/);

      process.env.AWS_S3_SIGNED_URL_EXPIRY = '10';
      expect(() => new S3StorageService()).toThrow(/AWS_S3_SIGNED_URL_EXPIRY/);
    });
  });

  describe('Object Key Generation & Path Traversal Protection', () => {
    it('generates collision-resistant UUID keys for duplicate filenames', () => {
      const service = new S3StorageService();
      const k1 = service.generateObjectKey('customer-artworks', 'brochure.pdf');
      const k2 = service.generateObjectKey('customer-artworks', 'brochure.pdf');

      expect(k1).not.toBe(k2);
      expect(k1).toMatch(/^customer-artworks\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.pdf$/);
      expect(k1).not.toContain('brochure');
    });

    it('rejects path traversal and unauthorized prefixes', () => {
      const service = new S3StorageService();
      expect(() => service.normalizeAndValidateKey('../etc/passwd')).toThrow(BadRequestException);
      expect(() => service.normalizeAndValidateKey('products/../../secret.pdf')).toThrow(BadRequestException);
      expect(() => service.normalizeAndValidateKey('products\\evil.png')).toThrow(BadRequestException);
      expect(() => service.normalizeAndValidateKey('unknown-prefix/file.png')).toThrow(BadRequestException);
      expect(() => service.normalizeAndValidateKey('products/file\0.png')).toThrow(BadRequestException);
    });

    it('correctly classifies public vs private prefixes and builds stable URLs', () => {
      const service = new S3StorageService();
      expect(service.isPublicKey('products/2026/12/a.webp')).toBe(true);
      expect(service.isPublicKey('categories/2026/12/b.png')).toBe(true);
      expect(service.isPublicKey('branding/2026/12/c.svg')).toBe(true);
      expect(service.isPublicKey('customer-artworks/2026/12/d.pdf')).toBe(false);

      expect(service.isPrivateKey('customer-artworks/2026/12/d.pdf')).toBe(true);
      expect(service.isPrivateKey('design-files/2026/12/e.ai')).toBe(true);
      expect(service.isPrivateKey('production-files/2026/12/f.pdf')).toBe(true);

      expect(service.buildStableMediaUrl('products/2026/12/a.webp')).toBe(
        '/api/v1/storage/public/products/2026/12/a.webp',
      );
      expect(service.buildStableMediaUrl('customer-artworks/2026/12/d.pdf')).toBe(
        '/api/v1/storage/private/customer-artworks/2026/12/d.pdf',
      );
    });
  });

  describe('Uploads, Large Multipart Streams & Temp File Cleanup', () => {
    it('uploads small buffer via PutObjectCommand without public ACL', async () => {
      const service = new S3StorageService();
      const buf = Buffer.from('hello-print-bazzar-image');
      const res = await service.uploadBuffer(buf, 'products', 'card.png', 'image/png', {
        validationProfile: 'media',
      });

      expect(res.storageKey).toMatch(/^products\/\d{4}\/\d{2}\/.+\.png$/);
      expect(res.fileUrl).toBe(`/api/v1/storage/public/${res.storageKey}`);
      expect(mockSend).toHaveBeenCalledTimes(1);
      const sentCommand = mockSend.mock.calls[0][0];
      expect(sentCommand.input.Bucket).toBe('printbazar-production-storage');
      expect(sentCommand.input.ACL).toBeUndefined();
    });

    it('uses multipart Upload for large files (>5MB) and cleans up temp disk file on success', async () => {
      const service = new S3StorageService();
      const tempPath = path.join(os.tmpdir(), `pb2-test-large-${Date.now()}.pdf`);
      // Create a 6 MB sparse temp file
      const fd = fs.openSync(tempPath, 'w');
      fs.writeSync(fd, Buffer.from('%PDF-1.7'), 0, 8, 0);
      fs.writeSync(fd, Buffer.from('EOF'), 0, 3, 6 * 1024 * 1024);
      fs.closeSync(fd);

      const mockFile = {
        originalname: 'large-brochure.pdf',
        mimetype: 'application/pdf',
        size: 6 * 1024 * 1024 + 3,
        path: tempPath,
      } as Express.Multer.File;

      const res = await service.uploadFile(mockFile, 'customer-artworks', {
        validationProfile: 'artwork',
        maxFileSizeBytes: 100 * 1024 * 1024,
      });

      expect(mockUploadDone).toHaveBeenCalledTimes(1);
      expect(res.fileUrl).toBe(`/api/v1/storage/private/${res.storageKey}`);
      expect(fs.existsSync(tempPath)).toBe(false);
    });

    it('cleans up temp file even when S3 upload fails (network error)', async () => {
      const service = new S3StorageService();
      const tempPath = path.join(os.tmpdir(), `pb2-test-fail-${Date.now()}.png`);
      fs.writeFileSync(tempPath, Buffer.from('fake-png-bytes'));

      mockUploadDone.mockRejectedValueOnce({
        name: 'NetworkingError',
        code: 'ETIMEDOUT',
        message: 'Connection timed out',
      });

      const mockFile = {
        originalname: 'artwork.png',
        mimetype: 'image/png',
        size: 14,
        path: tempPath,
      } as Express.Multer.File;

      await expect(
        service.uploadFile(mockFile, 'customer-artworks', { validationProfile: 'artwork' }),
      ).rejects.toThrow(ServiceUnavailableException);

      expect(fs.existsSync(tempPath)).toBe(false);
    });

    it('rejects invalid file types and oversized files and cleans up temp files', async () => {
      const service = new S3StorageService();
      const tempBadType = path.join(os.tmpdir(), `pb2-test-bad-${Date.now()}.exe`);
      fs.writeFileSync(tempBadType, Buffer.from('MZ'));

      await expect(
        service.uploadFile(
          {
            originalname: 'malware.exe',
            mimetype: 'application/x-msdownload',
            size: 2,
            path: tempBadType,
          } as Express.Multer.File,
          'customer-artworks',
          { validationProfile: 'artwork' },
        ),
      ).rejects.toThrow(BadRequestException);
      expect(fs.existsSync(tempBadType)).toBe(false);

      const tempOversized = path.join(os.tmpdir(), `pb2-test-big-${Date.now()}.pdf`);
      fs.writeFileSync(tempOversized, Buffer.from('%PDF'));
      await expect(
        service.uploadFile(
          {
            originalname: 'huge.pdf',
            mimetype: 'application/pdf',
            size: 101 * 1024 * 1024,
            path: tempOversized,
          } as Express.Multer.File,
          'customer-artworks',
          { validationProfile: 'artwork', maxFileSizeBytes: 100 * 1024 * 1024 },
        ),
      ).rejects.toThrow(BadRequestException);
      expect(fs.existsSync(tempOversized)).toBe(false);
    });

    it('handles multiple concurrent uploads safely without collisions', async () => {
      const service = new S3StorageService();
      const uploads = await Promise.all(
        Array.from({ length: 6 }, (_, i) =>
          service.uploadBuffer(Buffer.from(`file-${i}`), 'products', 'same-name.png', 'image/png'),
        ),
      );
      const uniqueKeys = new Set(uploads.map((u) => u.storageKey));
      expect(uniqueKeys.size).toBe(6);
    });
  });

  describe('Download, Metadata, Existence, Deletion & Error Mapping', () => {
    it('downloads object stream and buffer cleanly', async () => {
      const service = new S3StorageService();
      mockSend.mockResolvedValueOnce({
        Body: Readable.from([Buffer.from('print-'), Buffer.from('ready')]),
        ContentType: 'application/pdf',
        ContentLength: 11,
      });

      const buf = await service.downloadBuffer('customer-artworks/2026/12/test.pdf');
      expect(buf.toString()).toBe('print-ready');
    });

    it('maps missing S3 object (NoSuchKey / 404) to NotFoundException and exists() -> false', async () => {
      const service = new S3StorageService();
      mockSend.mockRejectedValueOnce({ name: 'NotFound', $metadata: { httpStatusCode: 404 } });
      expect(await service.exists('products/2026/12/missing.png')).toBe(false);

      mockSend.mockRejectedValueOnce({ name: 'NoSuchKey', $metadata: { httpStatusCode: 404 } });
      await expect(service.getObjectStream('products/2026/12/missing.png')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('maps AWS IAM AccessDenied (403) to ForbiddenException', async () => {
      const service = new S3StorageService();
      mockSend.mockRejectedValueOnce({ name: 'AccessDenied', $metadata: { httpStatusCode: 403 } });
      await expect(service.getMetadata('customer-artworks/2026/12/file.pdf')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('deletes managed S3 references and skips external non-S3 URLs', async () => {
      const service = new S3StorageService();
      const deleted = await service.deleteIfManagedS3Reference(
        '/api/v1/storage/public/products/2026/12/old.webp',
      );
      expect(deleted).toBe(true);
      expect(mockSend).toHaveBeenCalledTimes(1);

      const skipped = await service.deleteIfManagedS3Reference('https://images.unsplash.com/photo-123');
      expect(skipped).toBe(false);
      expect(mockSend).toHaveBeenCalledTimes(1);
    });

    it('generates presigned GET and PUT URLs with bounded expiration', async () => {
      const service = new S3StorageService();
      const getRes = await service.getPresignedGetUrl('customer-artworks/2026/12/art.pdf', {
        downloadFileName: 'Client Proof (Final).pdf',
        expiresIn: 300,
      });
      expect(getRes.expiresIn).toBe(300);
      expect(getRes.url).toContain('https://');

      const putRes = await service.getPresignedPutUrl('customer-artworks', 'design.pdf', 'application/pdf', {
        validationProfile: 'artwork',
      });
      expect(putRes.storageKey).toMatch(/^customer-artworks\/\d{4}\/\d{2}\/.+\.pdf$/);
      expect(putRes.fileUrl).toBe(`/api/v1/storage/private/${putRes.storageKey}`);
    });

    it('resolves legacy /uploads paths only when present in S3 and preserves static public assets', async () => {
      const service = new S3StorageService();

      expect(await service.resolveLegacyUploadReference('/images/home/hero-products.jpg')).toBe(
        '/images/home/hero-products.jpg',
      );
      expect(await service.resolveLegacyUploadReference('/brand-logo.png')).toBe('/brand-logo.png');

      mockSend.mockRejectedValueOnce({ name: 'NotFound', $metadata: { httpStatusCode: 404 } });
      expect(
        await service.resolveLegacyUploadReference(
          '/uploads/products/Modern_Warehouse_Storage_Aisles_1793731996649.webp',
        ),
      ).toBeNull();

      mockSend.mockResolvedValueOnce({});
      expect(
        await service.resolveLegacyUploadReference('/uploads/products/existing-card.webp'),
      ).toBe('/api/v1/storage/public/products/existing-card.webp');
    });

    it('persists and reads JSON settings documents from S3 and returns null on missing key', async () => {
      const service = new S3StorageService();
      await service.putJsonObject('branding/site-settings.json', { siteName: 'PRINT BAZZAR' });
      expect(mockSend).toHaveBeenCalledTimes(1);

      mockSend.mockResolvedValueOnce({
        Body: Readable.from([Buffer.from(JSON.stringify({ siteName: 'PRINT BAZZAR' }))]),
        ContentType: 'application/json',
      });
      const loaded = await service.getJsonObject<{ siteName: string }>('branding/site-settings.json');
      expect(loaded).toEqual({ siteName: 'PRINT BAZZAR' });

      mockSend.mockRejectedValueOnce({ name: 'NoSuchKey', $metadata: { httpStatusCode: 404 } });
      expect(await service.getJsonObject('branding/missing.json')).toBeNull();
    });
  });
});
