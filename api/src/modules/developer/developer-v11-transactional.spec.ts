import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { Readable } from 'stream';
import { detectMagicMimeType, DeveloperArtworkService } from './services/developer-artwork.service';
import { DeveloperCheckoutService } from './services/developer-checkout.service';
import { DeveloperLifecycleService } from './services/developer-lifecycle.service';
import { DeveloperWebhookService, isPrivateOrReservedIp } from './services/developer-webhook.service';
import { DeveloperCryptoService } from './security/developer-crypto.service';

describe('Developer Platform V1.1 — Transactional Checkout, Quarantine, Payments & Webhooks', () => {
  beforeEach(() => {
    process.env.DEVELOPER_MASTER_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    delete process.env.ALLOW_LOCAL_WEBHOOK_TESTING;
  });

  describe('1. Artwork Binary Magic-Byte Quarantine', () => {
    it('accepts valid PDF and PNG magic bytes and rejects spoofed HTML/script/EXE payloads', () => {
      expect(detectMagicMimeType(Buffer.from('%PDF-1.7\n...'))).toEqual({
        mimeType: 'application/pdf',
        isDangerous: false,
      });
      expect(detectMagicMimeType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]))).toEqual({
        mimeType: 'image/png',
        isDangerous: false,
      });
      expect(detectMagicMimeType(Buffer.from('<script>alert(1)</script>')).isDangerous).toBe(true);
      expect(detectMagicMimeType(Buffer.from('<svg onload=alert(1)>')).isDangerous).toBe(true);
      expect(detectMagicMimeType(Buffer.from([0x4d, 0x5a, 0x90, 0x00])).isDangerous).toBe(true);
    });

    it('rejects malicious spoofed PDF upload, deletes it from S3, and blocks expired uploads', async () => {
      const deletedKeys: string[] = [];
      const uploadAsset = {
        id: 'up-1',
        applicationId: 'app-1',
        customerId: 'cust-A',
        productId: null,
        purpose: 'ARTWORK',
        storageKey: 'customer-artworks/2026/12/fake.pdf',
        originalFileName: 'fake.pdf',
        declaredMimeType: 'application/pdf',
        fileSize: 64,
        status: 'QUARANTINED',
        expiresAt: new Date(Date.now() + 600000),
      };

      const prisma: any = {
        developerUploadAsset: {
          findUnique: jest.fn().mockResolvedValue(uploadAsset),
          update: jest.fn().mockResolvedValue({ ...uploadAsset, status: 'REJECTED' }),
        },
      };
      const s3: any = {
        getMetadata: jest.fn().mockResolvedValue({ contentLength: 64 }),
        getObjectStream: jest.fn().mockResolvedValue({
          stream: Readable.from([Buffer.from('<html><script>evil()</script></html>')]),
        }),
        deleteObject: jest.fn(async (k: string) => {
          deletedKeys.push(k);
        }),
      };
      const ordersSvc: any = {
        resolveVerifiedCustomerSession: jest.fn().mockResolvedValue({ customerId: 'cust-A', sessionId: 's-1' }),
      };

      const artSvc = new DeveloperArtworkService(prisma, s3, ordersSvc);
      await expect(
        artSvc.completeUpload('up-1', 'pbc_tok', {}, { applicationId: 'app-1' } as any),
      ).rejects.toThrow(BadRequestException);
      expect(deletedKeys).toEqual(['customer-artworks/2026/12/fake.pdf']);

      // Expired upload URL check
      uploadAsset.expiresAt = new Date(Date.now() - 1000);
      await expect(
        artSvc.completeUpload('up-1', 'pbc_tok', {}, { applicationId: 'app-1' } as any),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('2. Confirmation-Bound Order Creation, Stale Preview & Atomic Idempotency', () => {
    it('enforces Idempotency-Key, customerConfirmed, stale preview detection, and atomic duplicate replay', async () => {
      let currentUnitSubtotal = 1000;
      const savedPreviews = new Map<string, any>();
      const savedIdemp = new Map<string, any>();
      let createOrderCalls = 0;

      const prisma: any = {
        address: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'addr-1',
            customerId: 'cust-A',
            contactName: 'Synth A',
            phone: '+919000000001',
            street: '42 MG Road',
            city: 'Bengaluru',
            state: 'Karnataka',
            postalCode: '560001',
            country: 'India',
          }),
        },
        product: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'prod-1',
            sku: 'PB-VC',
            name: 'Synthetic VC',
            trackInventory: false,
            stockQuantity: 0,
            artworkRequirement: 'OPTIONAL',
          }),
        },
        customer: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'cust-A',
            userId: 'user-A',
            fullName: 'Synth A',
            email: 'a@example.com',
            phone: '+919000000001',
          }),
        },
        developerOrderPreview: {
          create: jest.fn(async ({ data }: any) => {
            const rec = { id: `prev-${savedPreviews.size + 1}`, ...data };
            savedPreviews.set(rec.id, rec);
            return rec;
          }),
          findUnique: jest.fn(async ({ where }: any) => savedPreviews.get(where.id) || null),
          update: jest.fn(async ({ where, data }: any) => {
            const cur = savedPreviews.get(where.id);
            const next = { ...cur, ...data };
            savedPreviews.set(where.id, next);
            return next;
          }),
        },
        developerIdempotencyKey: {
          create: jest.fn(async ({ data }: any) => {
            const k = `${data.applicationId}:${data.idempotencyKey}`;
            if (savedIdemp.has(k)) {
              const e: any = new Error('Unique');
              e.code = 'P2002';
              throw e;
            }
            const rec = { id: `idem-${savedIdemp.size + 1}`, ...data };
            savedIdemp.set(k, rec);
            return rec;
          }),
          findUnique: jest.fn(async ({ where }: any) => {
            const k = `${where.applicationId_idempotencyKey.applicationId}:${where.applicationId_idempotencyKey.idempotencyKey}`;
            return savedIdemp.get(k) || null;
          }),
          update: jest.fn(async ({ where, data }: any) => {
            for (const [k, v] of savedIdemp.entries()) {
              if (v.id === where.id) {
                const next = { ...v, ...data };
                savedIdemp.set(k, next);
                return next;
              }
            }
            return null;
          }),
          delete: jest.fn(async ({ where }: any) => {
            for (const [k, v] of savedIdemp.entries()) {
              if (v.id === where.id) savedIdemp.delete(k);
            }
          }),
        },
      };

      const pricingSvc: any = {
        calculateQuote: jest.fn(async () => ({
          quantity: 1000,
          unitPrice: currentUnitSubtotal / 1000,
          subtotal: currentUnitSubtotal,
          artworkFee: 0,
          designServiceFee: 0,
          additionalChargesTotal: 0,
          discountAmount: 0,
          productionDays: 2,
        })),
      };
      const shipCalc: any = {
        calculateShipping: jest.fn().mockResolvedValue({
          finalShippingAmount: 90,
          zone: { estimatedDeliveryDays: '2-3 days' },
        }),
      };
      const shipGst: any = {
        calculateShippingAndTax: jest.fn().mockResolvedValue({ gstAmount: 196.2, gstRatePercent: 18 }),
      };
      const coreOrders: any = {
        createOrder: jest.fn(async () => {
          createOrderCalls += 1;
          return {
            id: 'ord-erp-1',
            orderNumber: 'PB-20261212-0001',
            status: 'ORDER_CREATED',
            customerStatus: 'ORDER_CREATED',
            paymentStatus: 'PENDING',
            subtotal: 1000,
            taxAmount: 196.2,
            shippingAmount: 90,
            totalAmount: 1286.2,
            balanceAmount: 1286.2,
            createdAt: new Date(),
          };
        }),
      };
      const auditSvc: any = { log: jest.fn().mockResolvedValue(undefined) };
      const devOrders: any = {
        resolveVerifiedCustomerSession: jest.fn().mockResolvedValue({ customerId: 'cust-A', sessionId: 's-1' }),
      };
      const devArt: any = {
        resolveVerifiedUploadsForCustomer: jest.fn().mockResolvedValue([]),
      };

      const checkout = new DeveloperCheckoutService(
        prisma,
        pricingSvc,
        shipCalc,
        shipGst,
        coreOrders,
        auditSvc,
        devOrders,
        devArt,
      );

      const devCtx: any = { applicationId: 'app-1', applicationName: 'Test App', requestId: 'req-1' };

      // 1. Preview
      const preview = await checkout.previewOrder(
        'pbc_tok',
        {
          items: [{ productId: 'prod-1', quantity: 1000 }],
          shippingAddressId: 'addr-1',
          deliveryMethod: 'COURIER',
        },
        devCtx,
      );
      expect(preview.totals.grandTotal).toBe(1286.2);

      // 2. Missing Idempotency-Key -> 400
      await expect(
        checkout.createConfirmedOrder(
          'pbc_tok',
          undefined,
          { previewId: preview.previewId, confirmationHash: preview.confirmationHash, customerConfirmed: true },
          devCtx,
        ),
      ).rejects.toThrow(BadRequestException);

      // 3. Stale quotation when price drifts -> 409 PREVIEW_STALE
      currentUnitSubtotal = 1200;
      await expect(
        checkout.createConfirmedOrder(
          'pbc_tok',
          'idem-key-stale-001',
          { previewId: preview.previewId, confirmationHash: preview.confirmationHash, customerConfirmed: true },
          devCtx,
        ),
      ).rejects.toThrow(ConflictException);
      expect(createOrderCalls).toBe(0);

      // 4. Fresh preview & confirmed idempotent create + duplicate replay returns cached response
      currentUnitSubtotal = 1000;
      const freshPreview = await checkout.previewOrder(
        'pbc_tok',
        { items: [{ productId: 'prod-1', quantity: 1000 }], shippingAddressId: 'addr-1', deliveryMethod: 'COURIER' },
        devCtx,
      );
      const created = await checkout.createConfirmedOrder(
        'pbc_tok',
        'idem-key-commit-001',
        { previewId: freshPreview.previewId, confirmationHash: freshPreview.confirmationHash, customerConfirmed: true },
        devCtx,
      );
      expect(created.orderNumber).toBe('PB-20261212-0001');
      expect(createOrderCalls).toBe(1);

      const replay = await checkout.createConfirmedOrder(
        'pbc_tok',
        'idem-key-commit-001',
        { previewId: freshPreview.previewId, confirmationHash: freshPreview.confirmationHash, customerConfirmed: true },
        devCtx,
      );
      expect((replay as any).idempotentReplay).toBe(true);
      expect(createOrderCalls).toBe(1); // Never created twice!
    });
  });

  describe('3. Payment Session Security & Ownership', () => {
    it('creates Razorpay checkout session without exposing gateway secret and denies cross-customer payment access', async () => {
      const prisma: any = {
        order: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'ord-1',
            orderNumber: 'PB-1',
            customerId: 'cust-A',
            paymentStatus: 'PENDING',
            balanceAmount: 1286.2,
            totalAmount: 1286.2,
            paidAmount: 0,
            customer: { userId: 'user-A' },
            items: [],
            payments: [],
            invoices: [],
            packages: [],
            statusHistory: [],
          }),
        },
      };
      const paymentsSvc: any = {
        createPaymentIntent: jest.fn().mockResolvedValue({
          paymentId: 'pay-1',
          razorpayOrderId: 'order_rzp_123',
          amount: 128620,
          currency: 'INR',
          keyId: 'rzp_test_public_key',
        }),
      };
      const devOrders: any = {
        resolveVerifiedCustomerSession: jest.fn()
          .mockResolvedValueOnce({ customerId: 'cust-A' })
          .mockResolvedValueOnce({ customerId: 'cust-B' }),
      };

      const lifecycle = new DeveloperLifecycleService(prisma, {} as any, paymentsSvc, {} as any, {} as any, devOrders, {} as any);
      const session = await lifecycle.createPaymentSession('PB-1', 'pbc_A', {}, { applicationId: 'app-1' } as any);
      expect(session.razorpayOrderId).toBe('order_rzp_123');
      expect(JSON.stringify(session)).not.toContain('SECRET');

      await expect(
        lifecycle.getOrderPayments('PB-1', 'pbc_B', { applicationId: 'app-1' } as any),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('4. Webhook SSRF Protection & Durable Retry Scheduling', () => {
    it('blocks private IP ranges, localhost, AWS IMDS, and non-HTTPS webhook URLs', async () => {
      expect(isPrivateOrReservedIp('127.0.0.1')).toBe(true);
      expect(isPrivateOrReservedIp('169.254.169.254')).toBe(true);
      expect(isPrivateOrReservedIp('10.0.0.1')).toBe(true);
      expect(isPrivateOrReservedIp('192.168.1.10')).toBe(true);
      expect(isPrivateOrReservedIp('172.16.0.5')).toBe(true);
      expect(isPrivateOrReservedIp('8.8.8.8')).toBe(false);

      const cryptoSvc = new DeveloperCryptoService();
      const whSvc = new DeveloperWebhookService({} as any, cryptoSvc);

      await expect(whSvc.validateWebhookUrl('http://example.com/hook')).rejects.toThrow(BadRequestException);
      await expect(whSvc.validateWebhookUrl('https://169.254.169.254/latest/meta-data')).rejects.toThrow(BadRequestException);
      await expect(whSvc.validateWebhookUrl('https://127.0.0.1/hook')).rejects.toThrow(BadRequestException);
      await expect(whSvc.validateWebhookUrl('https://localhost/hook')).rejects.toThrow(BadRequestException);
    });
  });
});
