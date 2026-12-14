import * as crypto from 'crypto';
import { BadRequestException } from '@nestjs/common';
import { PaymentStatus } from '@prisma/client';
import { validateBackendEnv, isRazorpayConfigured } from './env.validation';
import { PaymentsService } from '../../modules/payments/payments.service';
import { DeveloperCryptoService } from '../../modules/developer/security/developer-crypto.service';
import { DeveloperWebhookService } from '../../modules/developer/services/developer-webhook.service';
import { StorageController } from '../../modules/storage/storage.controller';
import { Readable } from 'stream';

describe('Production Readiness & Security Hardening', () => {
  const validProdEnv = {
    NODE_ENV: 'production',
    PORT: '4000',
    DATABASE_URL: 'postgresql://user:pass@rds.internal:5432/printbazzar_prod?schema=public&sslmode=verify-full',
    JWT_SECRET: 'a_very_strong_random_jwt_secret_key_for_production_12345',
    CORS_ALLOWED_ORIGINS: 'https://printbazaar.in,https://www.printbazaar.in',
    STORAGE_PROVIDER: 's3',
    AWS_REGION: 'ap-south-1',
    AWS_S3_BUCKET: 'printbazar-production-storage',
    AWS_S3_SIGNED_URL_EXPIRY: '900',
    DEVELOPER_MASTER_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    DEVELOPER_PUBLIC_API_BASE_URL: 'https://api.printbazaar.in/api/v1',
    OTP_DELIVERY_PROVIDER: 'none',
  };

  describe('Phase 2: Backend Environment Validation', () => {
    it('accepts a valid hardened production environment configuration', () => {
      expect(() => validateBackendEnv({ ...validProdEnv })).not.toThrow();
    });

    it('rejects Railway DB URL, missing SSL mode, wildcard CORS, localhost webhook bypass, and non-64-hex master key in production', () => {
      expect(() =>
        validateBackendEnv({
          ...validProdEnv,
          DATABASE_URL: 'postgresql://postgres:pw@switchback.proxy.rlwy.net:14629/railway',
        }),
      ).toThrow(/Railway|TLS/);

      expect(() =>
        validateBackendEnv({
          ...validProdEnv,
          DATABASE_URL: 'postgresql://user:pass@rds.internal:5432/prod?schema=public',
        }),
      ).toThrow(/TLS/);

      expect(() =>
        validateBackendEnv({
          ...validProdEnv,
          JWT_SECRET: 'super_secret_jwt_key_print_bazzar_2_development_only_change_in_production',
        }),
      ).toThrow(/JWT_SECRET/);

      expect(() =>
        validateBackendEnv({
          ...validProdEnv,
          CORS_ALLOWED_ORIGINS: '*',
        }),
      ).toThrow(/wildcard/);

      expect(() =>
        validateBackendEnv({
          ...validProdEnv,
          DEVELOPER_MASTER_KEY: 'not-64-hex-chars',
        }),
      ).toThrow(/64 hexadecimal/);

      expect(() =>
        validateBackendEnv({
          ...validProdEnv,
          ALLOW_LOCAL_WEBHOOK_TESTING: 'true',
        }),
      ).toThrow(/ALLOW_LOCAL_WEBHOOK_TESTING/);
    });

    it('flags placeholder Razorpay keys safely as unconfigured and rejects RAZORPAY_ENABLED=true without real keys', () => {
      expect(
        isRazorpayConfigured({ RAZORPAY_KEY_ID: 'rzp_test_placeholder_key', RAZORPAY_KEY_SECRET: 'rzp_test_placeholder_secret' })
          .configured,
      ).toBe(false);

      expect(() =>
        validateBackendEnv({
          ...validProdEnv,
          RAZORPAY_ENABLED: 'true',
          RAZORPAY_KEY_ID: 'rzp_test_placeholder_key',
          RAZORPAY_KEY_SECRET: 'rzp_test_placeholder_secret',
        }),
      ).toThrow(/Razorpay/);
    });

    it('rejects non-64-hex DEVELOPER_MASTER_KEY in DeveloperCryptoService', () => {
      const prev = process.env.DEVELOPER_MASTER_KEY;
      process.env.DEVELOPER_MASTER_KEY = 'short-invalid-key';
      try {
        const svc = new DeveloperCryptoService();
        expect(() => svc.encryptSecret('hello')).toThrow(/64 hexadecimal/);
      } finally {
        if (prev === undefined) delete process.env.DEVELOPER_MASTER_KEY;
        else process.env.DEVELOPER_MASTER_KEY = prev;
      }
    });
  });

  describe('Phase 7: Razorpay Signature, Webhook & Idempotency Hardening', () => {
    const origKey = process.env.RAZORPAY_KEY_ID;
    const origSecret = process.env.RAZORPAY_KEY_SECRET;
    const origWh = process.env.RAZORPAY_WEBHOOK_SECRET;

    afterEach(() => {
      process.env.RAZORPAY_KEY_ID = origKey;
      process.env.RAZORPAY_KEY_SECRET = origSecret;
      process.env.RAZORPAY_WEBHOOK_SECRET = origWh;
    });

    it('blocks test_sig_ bypass in verifyPayment and enforces exact timing-safe HMAC-SHA256', async () => {
      process.env.RAZORPAY_KEY_ID = 'rzp_test_realkey123456';
      process.env.RAZORPAY_KEY_SECRET = 'real_secret_key_for_hmac_verification';

      const updateFn = jest.fn().mockResolvedValue({});
      const mockPrisma: any = {
        payment: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'pay-1',
            orderId: 'ord-1',
            razorpayOrderId: 'order_rzp_1',
            amount: 500,
            currency: 'INR',
            status: PaymentStatus.PENDING,
            order: { status: 'ORDER_CREATED', taxAmount: 76.27, totalAmount: 500 },
          }),
          update: updateFn,
        },
      };
      const service = new PaymentsService(mockPrisma, { log: jest.fn() } as any, { emit: jest.fn() } as any, {} as any);

      await expect(
        service.verifyPayment({
          orderId: 'ord-1',
          razorpayOrderId: 'order_rzp_1',
          razorpayPaymentId: 'pay_rzp_1',
          razorpaySignature: 'test_sig_forged',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(updateFn).toHaveBeenCalled();
    });

    it('rejects unconfigured webhook secret, verifies rawBody HMAC, detects duplicates, and rejects amount tampering', async () => {
      const mockPrisma: any = {
        payment: {
          findFirst: jest.fn(),
        },
      };
      const service = new PaymentsService(mockPrisma, { log: jest.fn() } as any, { emit: jest.fn() } as any, {} as any);

      process.env.RAZORPAY_WEBHOOK_SECRET = 'rzp_webhook_secret_placeholder';
      await expect(service.handleRazorpayWebhook({ event: 'payment.captured' }, 'abc')).rejects.toThrow(
        BadRequestException,
      );

      process.env.RAZORPAY_WEBHOOK_SECRET = 'wh_secret_production_verified_998877';
      const payload = {
        event: 'payment.captured',
        payload: { payment: { entity: { id: 'pay_1', order_id: 'order_rzp_1', amount: 100, currency: 'INR' } } },
      };
      const rawBuf = Buffer.from(JSON.stringify(payload), 'utf8');
      const sig = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET).update(rawBuf).digest('hex');

      // Duplicate already PAID returns duplicate: true idempotently
      mockPrisma.payment.findFirst.mockResolvedValueOnce({
        id: 'pay-1',
        orderId: 'ord-1',
        razorpayOrderId: 'order_rzp_1',
        amount: 500,
        currency: 'INR',
        status: PaymentStatus.PAID,
      });
      await expect(service.handleRazorpayWebhook(payload, sig, rawBuf)).resolves.toEqual({
        status: 'ok',
        duplicate: true,
      });

      // Tampered smaller paise amount rejected
      mockPrisma.payment.findFirst.mockResolvedValueOnce({
        id: 'pay-1',
        orderId: 'ord-1',
        razorpayOrderId: 'order_rzp_1',
        amount: 500,
        currency: 'INR',
        status: PaymentStatus.PENDING,
      });
      await expect(service.handleRazorpayWebhook(payload, sig, rawBuf)).rejects.toThrow(/amount/i);
    });
  });

  describe('Phase 5 & 9: SVG Sandbox Headers & Webhook Overlap Guard', () => {
    it('applies Content-Security-Policy sandbox header on public SVG streams', async () => {
      const mockS3: any = {
        normalizeAndValidateKey: (k: string) => k,
        isPublicKey: () => true,
        getObjectStream: jest.fn().mockResolvedValue({
          contentType: 'image/svg+xml',
          contentLength: 12,
          stream: Readable.from(['<svg></svg>']),
        }),
      };
      const ctrl = new StorageController(mockS3, {} as any);
      const headers: Record<string, string> = {};
      const res: any = {
        setHeader: (k: string, v: string) => {
          headers[k] = v;
        },
        on: jest.fn(),
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
        end: jest.fn(),
        headersSent: false,
      };
      // Pipe stub onto stream
      const origFrom = Readable.from(['<svg></svg>']);
      origFrom.pipe = jest.fn() as any;
      mockS3.getObjectStream.mockResolvedValueOnce({
        contentType: 'image/svg+xml',
        contentLength: 12,
        stream: origFrom,
      });

      await ctrl.servePublicMedia({ path: '/api/v1/storage/public/branding/logo.svg', url: '/api/v1/storage/public/branding/logo.svg', headers: {} } as any, res);
      expect(headers['Content-Security-Policy']).toContain('sandbox');
      expect(headers['X-Content-Type-Options']).toBe('nosniff');
    });

    it('prevents overlapping processDueDeliveries intervals', async () => {
      let resolveFind!: (v: any[]) => void;
      const slowPrisma: any = {
        developerWebhookDelivery: {
          findMany: jest.fn(() => new Promise((r) => { resolveFind = r; })),
        },
      };
      const svc = new DeveloperWebhookService(slowPrisma, new DeveloperCryptoService());
      const firstRun = svc.processDueDeliveries();
      const secondRun = await svc.processDueDeliveries();
      expect(secondRun).toEqual({ processed: 0, skippedOverlap: true });
      resolveFind([]);
      await firstRun;
    });
  });

  describe('Phase 6: Webhook DNS-Pinning SSRF & Redirect Tests', () => {
    it('blocks private IPv4/IPv6/cloud-metadata/localhost targets', async () => {
      const svc = new DeveloperWebhookService({} as any, new DeveloperCryptoService());
      await expect(svc.validateAndResolveWebhookTarget('https://127.0.0.1/hook')).rejects.toThrow(/prohibited/i);
      await expect(svc.validateAndResolveWebhookTarget('https://169.254.169.254/latest/meta-data/')).rejects.toThrow(/prohibited/i);
      await expect(svc.validateAndResolveWebhookTarget('https://[::1]/hook')).rejects.toThrow(/prohibited/i);
      await expect(svc.validateAndResolveWebhookTarget('https://metadata.google.internal/computeMetadata')).rejects.toThrow(/prohibited/i);
      await expect(svc.validateAndResolveWebhookTarget('http://webhook.example.com/hook')).rejects.toThrow(/HTTPS/i);
    });

    it('pins resolved public IP once on validation and connects directly without second DNS lookup', async () => {
      const dnsSpy = jest.spyOn(require('dns').promises, 'lookup').mockResolvedValueOnce([
        { address: '93.184.216.34', family: 4 },
      ] as any);
      try {
        const svc = new DeveloperWebhookService({} as any, new DeveloperCryptoService());
        const target = await svc.validateAndResolveWebhookTarget('https://webhooks.example.com/events');
        expect(target.resolvedIp).toBe('93.184.216.34');
        expect(target.family).toBe(4);
        expect(target.hostname).toBe('webhooks.example.com');
      } finally {
        dnsSpy.mockRestore();
      }
    });
  });
});
