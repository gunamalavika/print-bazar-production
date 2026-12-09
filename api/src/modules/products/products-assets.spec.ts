import { ProductsService } from './products.service';

describe('ProductsService S3 Asset Sanitization & Site Settings', () => {
  const createMockS3 = () => ({
    resolveLegacyUploadReference: jest.fn(async (rawUrl: string) => {
      if (rawUrl.includes('missing')) return null;
      if (rawUrl.startsWith('/uploads/products/')) {
        return `/api/v1/storage/public/${rawUrl.replace(/^\/uploads\//, '')}`;
      }
      return rawUrl;
    }),
    getJsonObject: jest.fn(),
    putJsonObject: jest.fn(async () => undefined),
    deleteIfManagedS3Reference: jest.fn(async () => true),
  });

  const createMockPrisma = () => ({
    product: {
      findMany: jest.fn(async () => [
        {
          id: 'prod-1',
          name: 'Sample Flyer',
          slug: 'sample-flyer',
          images: [
            { id: 'img-1', url: '/uploads/products/missing-flyer.webp', isPrimary: true },
            { id: 'img-2', url: '/api/v1/storage/public/products/2026/12/real-flyer.webp', isPrimary: false },
          ],
          category: { id: 'cat-1', name: 'Flyers', image: '/uploads/categories/missing-cat.png' },
          banner: {
            desktopImageUrl: '/uploads/products/missing-banner.jpg',
            mobileImageUrl: '/api/v1/storage/public/products/2026/12/real-mobile.jpg',
          },
          howToOrderConfig: {
            thumbnailUrl: '/uploads/products/missing-thumb.png',
          },
        },
      ]),
    },
  });

  it('drops missing legacy /uploads paths from product payloads while keeping valid S3 URLs', async () => {
    const prisma = createMockPrisma() as any;
    const s3 = createMockS3() as any;
    const service = new ProductsService(prisma, s3);

    const results = await service.listProducts({});
    expect(results).toHaveLength(1);
    expect(results[0].images).toEqual([
      { id: 'img-2', url: '/api/v1/storage/public/products/2026/12/real-flyer.webp', isPrimary: false },
    ]);
    expect(results[0].category.image).toBeNull();
    expect(results[0].banner.desktopImageUrl).toBeNull();
    expect(results[0].banner.mobileImageUrl).toBe('/api/v1/storage/public/products/2026/12/real-mobile.jpg');
    expect(results[0].howToOrderConfig.thumbnailUrl).toBeNull();
  });

  it('reads site settings from S3, sanitizes dead /uploads references, and deletes replaced branding assets', async () => {
    const prisma = createMockPrisma() as any;
    const s3 = createMockS3() as any;

    s3.getJsonObject.mockResolvedValueOnce({
      heroImageUrl: '/api/v1/storage/public/branding/2026/12/old-hero.webp',
      heroImages: [
        { id: 's1', imageUrl: '/uploads/products/missing-slide.webp', isActive: true },
        { id: 's2', imageUrl: '/api/v1/storage/public/branding/2026/12/old-hero.webp', isActive: true },
      ],
    });

    const service = new ProductsService(prisma, s3);
    const loaded = await service.getSiteSettings();
    expect(loaded.heroImages).toHaveLength(1);
    expect(loaded.heroImages[0].imageUrl).toBe('/api/v1/storage/public/branding/2026/12/old-hero.webp');

    s3.getJsonObject.mockResolvedValueOnce({
      heroImageUrl: '/api/v1/storage/public/branding/2026/12/old-hero.webp',
      heroImages: [
        { id: 's2', imageUrl: '/api/v1/storage/public/branding/2026/12/old-hero.webp', isActive: true },
      ],
    });

    await service.updateSiteSettings({
      heroImageUrl: '/api/v1/storage/public/branding/2026/12/new-hero.webp',
      heroImages: [
        { id: 's2', imageUrl: '/api/v1/storage/public/branding/2026/12/new-hero.webp', isActive: true },
      ],
    });

    expect(s3.putJsonObject).toHaveBeenCalledWith(
      'branding/site-settings.json',
      expect.objectContaining({
        heroImageUrl: '/api/v1/storage/public/branding/2026/12/new-hero.webp',
      }),
    );
    expect(s3.deleteIfManagedS3Reference).toHaveBeenCalledWith(
      '/api/v1/storage/public/branding/2026/12/old-hero.webp',
    );
  });
});
