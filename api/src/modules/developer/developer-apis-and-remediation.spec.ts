import { ForbiddenException, NotFoundException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { DeveloperCatalogService } from './services/developer-catalog.service';
import { DeveloperPricingService } from './services/developer-pricing.service';
import { DeveloperShippingService } from './services/developer-shipping.service';
import { DeveloperStoreService } from './services/developer-store.service';
import { DeveloperOrdersService } from './services/developer-orders.service';
import { DeveloperDocsService } from './services/developer-docs.service';
import { DeveloperCryptoService } from './security/developer-crypto.service';
import { PricingService } from '../pricing/pricing.service';
import { OrdersService } from '../orders/orders.service';
import { InvoicesService } from '../invoices/invoices.service';
import { UserRole } from '../../common/types/roles';

describe('Developer Platform V1.0 — Domain APIs, Storefront Parity & Security Remediation', () => {
  const syntheticProduct: any = {
    id: 'prod-synth-1',
    sku: 'PB-SYNTH-VC',
    slug: 'synthetic-visiting-cards',
    name: 'Synthetic Visiting Cards',
    description: 'Test visiting cards',
    status: 'PUBLISHED',
    isActive: true,
    pricingModel: 'BULK_RANGE',
    basePrice: 200,
    minQuantity: 100,
    maxQuantity: 10000,
    quantityStep: 100,
    productionDays: 2,
    defaultSize: '89mm x 51mm',
    trackInventory: false,
    stockQuantity: 0,
    allowMultipleVariants: true,
    variantDimensions: ['size'],
    artworkRequirement: 'OPTIONAL',
    artworkPrice: 0,
    artworkQualityVerification: true,
    minimumArtworkMegapixels: 1.0,
    artworkFileFormats: ['PDF', 'AI'],
    maxArtworkFileSizeMb: 100,
    referenceImageRequirement: 'DISABLED',
    designServiceRequirement: 'OPTIONAL',
    designServiceFee: 150,
    designGuidelines: '300 DPI CMYK',
    pricingSource: { apiKey: 'LEAK_TEST_KEY', spreadsheetId: 'sheet-secret', rawSyncedData: { cost: 1 } },
    category: { id: 'cat-1', name: 'Visiting Cards', slug: 'visiting-cards', parent: null },
    images: [{ url: '/api/v1/storage/public/products/vc.jpg', altText: 'VC', isPrimary: true }],
    optionGroups: [
      {
        id: 'grp-1',
        code: 'paper_stock',
        name: 'Paper Stock',
        inputType: 'SELECT',
        isRequired: true,
        isCustomerVisible: true,
        isActive: true,
        options: [
          { id: 'opt-1', label: '350 GSM', value: '350_gsm', isActive: true, isDefault: true, priceModifier: 0, priceModifierType: 'FIXED' },
        ],
      },
      {
        id: 'grp-hidden',
        code: 'internal_press_plate',
        name: 'Internal Plate',
        inputType: 'SELECT',
        isRequired: false,
        isCustomerVisible: false,
        isActive: true,
        options: [{ id: 'opt-h', label: 'CTP', value: 'ctp', isActive: true }],
      },
    ],
    configurationRules: [
      {
        id: 'rule-inv',
        name: 'Invalid Test Combo',
        conditionGroupCode: 'paper_stock',
        conditionOperator: 'EQUALS',
        conditionOptionValue: 'blocked_stock',
        actionType: 'INVALID_COMBINATION',
        actionPayload: { errorMessage: 'Blocked stock is not supported.' },
        isActive: true,
      },
    ],
    pricingMatrices: [
      { id: 'pm-1', minQty: 100, maxQty: 100, unitPrice: 2.0, attributeCombination: { paper_stock: '350_gsm' } },
      { id: 'pm-2', minQty: 1000, maxQty: 1000, unitPrice: 1.0, attributeCombination: { paper_stock: '350_gsm' } },
    ],
    additionalPricings: [],
    updatedAt: new Date('2026-06-01T00:00:00.000Z'),
  };

  it('excludes pricingSource & hidden option groups from public developer product detail and supports pagination', async () => {
    const prisma: any = {
      productCategory: { findFirst: jest.fn().mockResolvedValue({ id: 'cat-1' }) },
      product: {
        findMany: jest.fn().mockResolvedValue([syntheticProduct]),
        count: jest.fn().mockResolvedValue(1),
      },
    };
    const productsService: any = {
      listCategories: jest.fn().mockResolvedValue([{ id: 'cat-1', name: 'Visiting Cards', slug: 'visiting-cards', _count: { products: 1 } }]),
      getProductBySlug: jest.fn().mockResolvedValue(syntheticProduct),
    };

    const catalog = new DeveloperCatalogService(prisma, productsService);
    const list = await catalog.listProducts({ page: 1, limit: 10, categorySlug: 'visiting-cards' });
    expect(list.meta.total).toBe(1);
    expect((list.data[0] as any).pricingSource).toBeUndefined();

    const detail = await catalog.getProductDetail('synthetic-visiting-cards');
    expect((detail as any).pricingSource).toBeUndefined();
    expect(detail.optionGroups.map((g: any) => g.code)).toEqual(['paper_stock']);
  });

  it('removes silent product fallback in PricingService and returns 404 on unknown productId', async () => {
    const prisma: any = {
      product: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const pricingService = new PricingService(prisma, {} as any, {} as any);
    await expect(
      pricingService.calculateQuote({ productId: 'non-existent-slug', quantity: 100 }),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.product.findFirst).toHaveBeenCalledTimes(1);
  });

  it('maintains storefront quote parity and flags incomplete estimates when pincode is missing', async () => {
    const prisma: any = {
      product: { findFirst: jest.fn().mockResolvedValue(syntheticProduct) },
      shippingPincode: { findUnique: jest.fn().mockResolvedValue({ state: 'Karnataka' }) },
    };
    const shippingCalc: any = {
      calculateShipping: jest.fn().mockResolvedValue({
        status: 'CALCULATED',
        finalShippingAmount: 90,
        baseShippingCharge: 90,
        freeShippingThreshold: 2000,
        isFreeShippingApplied: false,
        zone: { id: 'z1', code: 'SOUTH', name: 'South Metro', estimatedDeliveryDays: '2-3 days' },
        pincodeLocation: { city: 'Bengaluru', state: 'Karnataka', estimatedDays: '2-3 days' },
      }),
    };
    const shippingGst: any = {
      calculateShippingAndTax: jest.fn().mockResolvedValue({
        cgst: 98.1,
        sgst: 98.1,
        igst: 196.2,
        gstAmount: 196.2,
        gstRatePercent: 18,
        matchedZone: { id: 'z1', zoneName: 'South Metro', pincodePrefix: '56', shippingCharge: 90 },
      }),
    };
    const shipConfig: any = {
      getConfiguration: jest.fn().mockResolvedValue({ originState: 'Karnataka' }),
    };

    const corePricing = new PricingService(prisma, shippingGst, shippingCalc);
    const devPricing = new DeveloperPricingService(prisma, corePricing, shipConfig);

    const storefrontQuote = await corePricing.calculateQuote({
      productId: 'prod-synth-1',
      quantity: 1000,
      fieldValues: { paper_stock: '350_gsm' },
      shippingPincode: '560001',
      deliveryMethod: 'COURIER',
    });

    const devQuote = await devPricing.calculateQuote({
      productId: 'prod-synth-1',
      quantity: 1000,
      fieldValues: { paper_stock: '350_gsm' },
      shippingPincode: '560001',
      deliveryMethod: 'COURIER',
    });

    expect(devQuote.grandTotal).toBe(storefrontQuote.grandTotal);
    expect(devQuote.pricing.subtotal).toBe(storefrontQuote.subtotal);
    expect(devQuote.isCompleteQuote).toBe(true);
    expect(devQuote.tax.taxType).toBe('CGST_SGST');

    const incompleteQuote = await devPricing.calculateQuote({
      productId: 'prod-synth-1',
      quantity: 1000,
      fieldValues: { paper_stock: '350_gsm' },
      deliveryMethod: 'COURIER',
    });
    expect(incompleteQuote.isCompleteQuote).toBe(false);
    expect(incompleteQuote.shipping.status).toBe('PENDING_PINCODE');
    expect(incompleteQuote.shipping.isFreeShippingApplied).toBe(false);
    expect(incompleteQuote.shipping.estimatedShipping).toBeNull();
  });

  it('distinguishes confirmed pincode serviceability vs default national estimate', async () => {
    const prisma: any = {
      shippingPincode: {
        findUnique: jest.fn()
          .mockResolvedValueOnce({ id: 'pin-1', deliveryRestrictions: null })
          .mockResolvedValueOnce(null),
      },
    };
    const shipCalc: any = {
      checkServiceability: jest.fn().mockResolvedValue({
        pincode: '560001',
        city: 'Bengaluru',
        state: 'Karnataka',
        zone: { zoneCode: 'SOUTH', zoneName: 'South Metro' },
        isServiceable: true,
        estimatedDays: '2-3 business days',
        additionalSurcharge: 0,
        message: 'Available',
      }),
    };
    const devShip = new DeveloperShippingService(prisma, shipCalc);
    const confirmed = await devShip.checkServiceability({ pincode: '560001' });
    expect(confirmed.serviceabilityConfidence).toBe('CONFIRMED');

    const fallback = await devShip.checkServiceability({ pincode: '799001' });
    expect(fallback.serviceabilityConfidence).toBe('DEFAULT_NATIONAL_ESTIMATE');
    expect(fallback.limitations.length).toBeGreaterThan(0);
  });

  it('enforces OTP provider dependency, verifies OTP, and denies cross-customer & expired token order access', async () => {
    process.env.DEVELOPER_MASTER_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    const cryptoService = new DeveloperCryptoService();
    let savedChallenge: any = null;
    let savedSession: any = null;
    let capturedOtp = '';

    const prisma: any = {
      developerPlatformSetting: { findUnique: jest.fn().mockResolvedValue({ otpEnabled: true, otpExpirySeconds: 300, otpMaxAttempts: 5 }) },
      customerVerificationChallenge: {
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn(async ({ data }: any) => {
          savedChallenge = { id: 'chal-1', attempts: 0, ...data };
          return savedChallenge;
        }),
        findUnique: jest.fn(async () => savedChallenge),
        update: jest.fn(async ({ data }: any) => {
          if (data.attempts?.increment) savedChallenge.attempts += 1;
          if (data.consumedAt) savedChallenge.consumedAt = data.consumedAt;
          return savedChallenge;
        }),
      },
      customer: { findFirst: jest.fn().mockResolvedValue({ id: 'cust-A', phone: '+919876543210', email: 'a@example.com' }) },
      customerReadSession: {
        create: jest.fn(async ({ data }: any) => {
          savedSession = { id: 'sess-1', ...data };
          return savedSession;
        }),
        findUnique: jest.fn(async ({ where }: any) => (savedSession && savedSession.tokenHash === where.tokenHash ? savedSession : null)),
      },
      order: {
        findFirst: jest.fn(async ({ where }: any) => {
          const num = where.OR[0].orderNumber;
          if (num === 'PB-2026-A') {
            return { id: 'o-a', orderNumber: 'PB-2026-A', customerId: 'cust-A', status: 'PRINTING', customerStatus: 'IN_PRODUCTION', deliveryMethod: 'COURIER', paymentStatus: 'PAID', totalAmount: 1000, paidAmount: 1000, balanceAmount: 0, items: [], packages: [] };
          }
          if (num === 'PB-2026-B') {
            return { id: 'o-b', orderNumber: 'PB-2026-B', customerId: 'cust-B', status: 'PRINTING', customerStatus: 'IN_PRODUCTION', deliveryMethod: 'COURIER', paymentStatus: 'PAID', totalAmount: 2000, paidAmount: 2000, balanceAmount: 0, items: [], packages: [] };
          }
          return null;
        }),
      },
      $transaction: jest.fn(async (ops: any[]) => Promise.all(ops)),
    };

    const devCtx: any = { applicationId: 'app-1', scopes: ['customers:verify', 'orders:read'] };
    const ordersSvc = new DeveloperOrdersService(prisma, cryptoService);

    // 1. Without provider configured -> 503
    await expect(ordersSvc.requestOtp({ identifier: '+919876543210' }, devCtx)).rejects.toThrow(
      ServiceUnavailableException,
    );

    // 2. With approved test provider -> sends OTP & verifies
    ordersSvc.setOtpProvider({
      name: 'test-sms',
      isConfigured: () => true,
      sendOtp: async (payload) => {
        capturedOtp = payload.otp;
      },
    });

    const reqRes = await ordersSvc.requestOtp({ identifier: '+919876543210', channel: 'SMS' }, devCtx);
    expect(reqRes.challengeId).toBe('chal-1');
    expect(capturedOtp).toMatch(/^[0-9]{6}$/);

    const verifyRes = await ordersSvc.verifyOtp({ challengeId: 'chal-1', otp: capturedOtp }, devCtx);
    expect(verifyRes.customerReadToken).toMatch(/^pbc_/);

    // 3. Own order succeeds and omits raw address/auditLogs
    const ownOrder = await ordersSvc.getVerifiedOrderByNumber('PB-2026-A', verifyRes.customerReadToken, devCtx);
    expect(ownOrder.orderNumber).toBe('PB-2026-A');
    expect((ownOrder as any).shippingAddress).toBeUndefined();
    expect((ownOrder as any).auditLogs).toBeUndefined();

    // 4. Cross-customer order denied (403)
    await expect(
      ordersSvc.getVerifiedOrderByNumber('PB-2026-B', verifyRes.customerReadToken, devCtx),
    ).rejects.toThrow(ForbiddenException);

    // 5. Expired customer token denied (401)
    savedSession.expiresAt = new Date(Date.now() - 1000);
    await expect(
      ordersSvc.getVerifiedOrderByNumber('PB-2026-A', verifyRes.customerReadToken, devCtx),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('remediates unauthenticated & cross-customer access on core OrdersService and InvoicesService', async () => {
    const prisma: any = {
      order: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'ord-1',
          orderNumber: 'PB-2026-0001',
          customerId: 'cust-A',
          status: 'ORDER_CREATED',
          customer: { id: 'cust-A', userId: 'user-A', email: 'a@example.com', phone: '9999999999' },
          items: [],
          internalNotes: 'SECRET_STAFF_NOTE',
          auditLogs: [{ id: 'audit-1' }],
        }),
      },
      invoice: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'inv-1',
          invoiceNumber: 'INV-PB-2026-0001',
          order: { customerId: 'cust-A', customer: { userId: 'user-A', email: 'a@example.com' } },
        }),
        findMany: jest.fn().mockResolvedValue([{ id: 'inv-1' }]),
      },
      user: { findUnique: jest.fn().mockResolvedValue(null) },
    };

    const ordersService = new OrdersService(prisma, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any);
    const invoicesService = new InvoicesService(prisma);

    // Unauthenticated denied
    await expect(ordersService.getOrderDetails('PB-2026-0001', undefined)).rejects.toThrow(ForbiddenException);
    await expect(invoicesService.getInvoiceByNumber('INV-PB-2026-0001', undefined)).rejects.toThrow(ForbiddenException);

    // Cross-customer denied
    const customerB = { sub: 'user-B', email: 'b@example.com', role: UserRole.CUSTOMER, customerId: 'cust-B' };
    await expect(ordersService.getOrderDetails('PB-2026-0001', customerB)).rejects.toThrow(ForbiddenException);
    await expect(invoicesService.getInvoiceByNumber('INV-PB-2026-0001', customerB)).rejects.toThrow(ForbiddenException);
    await expect(invoicesService.getInvoicesForOrder('ord-1', customerB)).rejects.toThrow(ForbiddenException);

    // Verified owner succeeds & internalNotes/auditLogs stripped for customer
    const customerA = { sub: 'user-A', email: 'a@example.com', role: UserRole.CUSTOMER, customerId: 'cust-A' };
    const ownOrder = await ordersService.getOrderDetails('PB-2026-0001', customerA);
    expect(ownOrder.orderNumber).toBe('PB-2026-0001');
    expect(ownOrder.internalNotes).toBeNull();
    expect(ownOrder.auditLogs).toEqual([]);

    const ownInvoice = await invoicesService.getInvoiceByNumber('INV-PB-2026-0001', customerA);
    expect(ownInvoice.invoiceNumber).toBe('INV-PB-2026-0001');
  });

  it('generates consistent scoped OpenAPI 3.0, Postman collection, and AI tool definitions', () => {
    const docs = new DeveloperDocsService();
    const openApi = docs.buildOpenApiSpec(['products:read', 'pricing:calculate']);
    expect(openApi.openapi).toBe('3.0.3');
    expect(Object.keys(openApi.paths)).toContain('/developer/pricing/quote');
    expect(Object.keys(openApi.paths)).not.toContain('/developer/orders');

    const tools = docs.buildAiToolDefinitions(['products:read']);
    expect(tools.tools.some((t: any) => t.function.name === 'listCatalogProducts')).toBe(true);
    expect(tools.tools.some((t: any) => t.function.name === 'getVerifiedCustomerOrder')).toBe(false);

    const postman = docs.buildPostmanCollection();
    expect(postman.item.length).toBeGreaterThanOrEqual(14);
  });
});
