import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { StorageAccessService } from './storage-access.service';
import { StorageController } from './storage.controller';
import { S3StorageService } from './s3-storage.service';
import { AdminCatalogueService } from '../products/admin-catalogue.service';
import { JwtPayload, UserRole } from '../../common/types/roles';

describe('Storage Access Control & DB Consistency', () => {
  const originalEnv = process.env;

  let s3Storage: S3StorageService;
  let prisma: any;
  let accessService: StorageAccessService;
  let controller: StorageController;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      STORAGE_PROVIDER: 's3',
      AWS_REGION: 'ap-south-1',
      AWS_S3_BUCKET: 'printbazar-production-storage',
      AWS_S3_SIGNED_URL_EXPIRY: '900',
    };

    s3Storage = new S3StorageService();
    prisma = {
      artworkVersion: { findFirst: jest.fn().mockResolvedValue(null) },
      orderItem: { findMany: jest.fn().mockResolvedValue([]) },
      invoice: { findFirst: jest.fn().mockResolvedValue(null) },
      customer: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    accessService = new StorageAccessService(prisma, s3Storage);
    controller = new StorageController(s3Storage, accessService);
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('blocks private S3 prefixes on public media endpoint', async () => {
    const req = { params: { 0: 'customer-artworks/2026/12/secret.pdf' }, headers: {} } as any;
    const res = {} as any;

    await expect(controller.servePublicMedia(req, res)).rejects.toThrow(ForbiddenException);
  });

  it('rejects unauthenticated access to private keys', async () => {
    await expect(
      accessService.authorizeReadAccess(undefined, 'customer-artworks/2026/12/file.pdf'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows authenticated staff roles to access private operational files', async () => {
    const designer: JwtPayload = {
      sub: 'staff-1',
      email: 'prepress@printbazzar.com',
      role: UserRole.DESIGNER_PREPRESS,
    };

    const key = await accessService.authorizeReadAccess(
      designer,
      'customer-artworks/2026/12/file.pdf',
    );
    expect(key).toBe('customer-artworks/2026/12/file.pdf');
  });

  it('allows a customer to access their own order artwork', async () => {
    const customerA: JwtPayload = {
      sub: 'user-a',
      email: 'a@example.com',
      role: UserRole.CUSTOMER,
      customerId: 'cust-a',
    };
    prisma.artworkVersion.findFirst.mockResolvedValueOnce({ id: 'art-1' });

    const key = await accessService.authorizeReadAccess(
      customerA,
      'customer-artworks/2026/12/a-file.pdf',
    );
    expect(key).toBe('customer-artworks/2026/12/a-file.pdf');
  });

  it('prevents cross-customer file access (Customer B cannot read Customer A file)', async () => {
    const customerB: JwtPayload = {
      sub: 'user-b',
      email: 'b@example.com',
      role: UserRole.CUSTOMER,
      customerId: 'cust-b',
    };
    jest.spyOn(s3Storage, 'getMetadata').mockResolvedValueOnce({
      storageKey: 'customer-artworks/2026/12/a-file.pdf',
      metadata: { uploaderid: 'user-a' },
    });

    await expect(
      accessService.authorizeReadAccess(customerB, 'customer-artworks/2026/12/a-file.pdf'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('returns NotFoundException when requesting signed URL for missing S3 object', async () => {
    const admin: JwtPayload = {
      sub: 'admin-1',
      email: 'admin@printbazzar.com',
      role: UserRole.ADMIN_MANAGER,
    };
    jest.spyOn(s3Storage, 'exists').mockResolvedValueOnce(false);

    await expect(
      controller.createSignedReadUrl(
        { storageKey: 'customer-artworks/2026/12/nonexistent.pdf' },
        admin,
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('prevents customers from requesting presigned upload into public storefront folders', async () => {
    const customer: JwtPayload = {
      sub: 'user-a',
      email: 'a@example.com',
      role: UserRole.CUSTOMER,
    };

    await expect(
      controller.createPresignedUpload(
        {
          folder: 'products',
          originalFileName: 'hack.png',
          contentType: 'image/png',
          fileSize: 1024,
        },
        customer,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rolls back uploaded S3 object if DB transaction fails during AdminCatalogueService.uploadProductImage', async () => {
    const mockS3: any = {
      uploadFile: jest.fn().mockResolvedValue({
        storageKey: 'products/2026/12/rolled-back.png',
        fileUrl: '/api/v1/storage/public/products/2026/12/rolled-back.png',
        contentType: 'image/png',
        size: 100,
        originalFileName: 'test.png',
      }),
      deleteIfManagedS3Reference: jest.fn().mockResolvedValue(true),
      extractS3Key: jest.fn((k: string) => k),
      buildStableMediaUrl: jest.fn((k: string) => `/api/v1/storage/public/${k}`),
    };

    const mockPrisma: any = {
      product: {
        findUnique: jest.fn().mockResolvedValue({ id: 'prod-1', name: 'Visiting Cards' }),
      },
      $transaction: jest.fn().mockRejectedValue(new Error('DB constraint error')),
    };
    const mockAudit: any = { log: jest.fn() };

    const catService = new AdminCatalogueService(mockPrisma, mockAudit, mockS3);

    await expect(
      catService.uploadProductImage(
        'prod-1',
        { originalname: 'test.png', mimetype: 'image/png', size: 100 } as any,
      ),
    ).rejects.toThrow('DB constraint error');

    expect(mockS3.deleteIfManagedS3Reference).toHaveBeenCalledWith(
      'products/2026/12/rolled-back.png',
    );
  });

  it('deletes managed S3 object when ProductImage is deleted and unreferenced', async () => {
    const mockS3: any = {
      deleteIfManagedS3Reference: jest.fn().mockResolvedValue(true),
      extractS3Key: jest.fn().mockReturnValue('products/2026/12/img1.webp'),
      buildStableMediaUrl: jest.fn().mockReturnValue('/api/v1/storage/public/products/2026/12/img1.webp'),
    };
    const mockPrisma: any = {
      productImage: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'img-1',
          productId: 'prod-1',
          isPrimary: false,
          storageKey: 'products/2026/12/img1.webp',
          url: '/api/v1/storage/public/products/2026/12/img1.webp',
        }),
        delete: jest.fn().mockResolvedValue({}),
        count: jest.fn().mockResolvedValue(0),
      },
    };
    const mockAudit: any = { log: jest.fn() };

    const catService = new AdminCatalogueService(mockPrisma, mockAudit, mockS3);
    await catService.deleteProductImage('prod-1', 'img-1', 'admin-1');

    expect(mockS3.deleteIfManagedS3Reference).toHaveBeenCalledWith('products/2026/12/img1.webp');
  });
});
