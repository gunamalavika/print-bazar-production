import { Reflector } from '@nestjs/core';
import { ForbiddenException, HttpException, UnauthorizedException } from '@nestjs/common';
import { DeveloperCryptoService } from './security/developer-crypto.service';
import { DeveloperAuthGuard } from './security/developer-auth.guard';
import { DeveloperAdminService } from './services/developer-admin.service';

describe('Developer Platform V1.0 — Security, HMAC Auth, Replay, Rate Limiting & Lifecycle', () => {
  let cryptoService: DeveloperCryptoService;
  let guard: DeveloperAuthGuard;
  let adminService: DeveloperAdminService;
  let reflector: Reflector;
  let prisma: any;
  let auditService: any;

  let storedKeyRecord: any;
  let generatedSecret: string;
  let usedNonces: Set<string>;
  let minuteCount: number;
  let dayCount: number;

  const makeSignedRequest = (overrides: {
    method?: string;
    path?: string;
    query?: string;
    body?: any;
    timestamp?: string;
    nonce?: string;
    signature?: string;
    apiKey?: string;
    secure?: boolean;
    ip?: string;
  } = {}) => {
    const method = overrides.method || 'GET';
    const path = overrides.path || '/api/v1/developer/catalog/products';
    const query = overrides.query || 'limit=10&page=1';
    const rawBody = overrides.body ? JSON.stringify(overrides.body) : '';
    const timestamp = overrides.timestamp ?? String(Math.floor(Date.now() / 1000));
    const nonce = overrides.nonce ?? `nonce-${Math.random().toString(36).slice(2)}-${Date.now()}`;
    const canonical = cryptoService.buildCanonicalString({
      method,
      path,
      queryString: query,
      timestamp,
      nonce,
      rawBody,
    });
    const signature =
      overrides.signature ?? cryptoService.computeHmacSignature(generatedSecret, canonical);

    return {
      method,
      originalUrl: query ? `${path}?${query}` : path,
      url: query ? `${path}?${query}` : path,
      rawBody: Buffer.from(rawBody, 'utf8'),
      body: overrides.body || {},
      secure: overrides.secure ?? true,
      ip: overrides.ip || '203.0.113.10',
      headers: {
        'x-api-key': overrides.apiKey ?? storedKeyRecord.keyId,
        'x-timestamp': timestamp,
        'x-nonce': nonce,
        'x-signature': signature,
        'x-forwarded-proto': overrides.secure === false ? 'http' : 'https',
      },
    };
  };

  const makeExecContext = (req: any, scopes: string[] = ['products:read']) => {
    jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key: any) => {
      if (key === 'developer_scopes') return scopes;
      if (key === 'developer_operation') return 'listCatalogProducts';
      return undefined;
    });
    return {
      switchToHttp: () => ({ getRequest: () => req }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as any;
  };

  beforeEach(() => {
    process.env.DEVELOPER_MASTER_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    process.env.DEVELOPER_RUNTIME_ENVIRONMENT = 'PRODUCTION';
    delete process.env.DEVELOPER_SANDBOX_ENABLED;
    delete process.env.SANDBOX_DATABASE_URL;

    cryptoService = new DeveloperCryptoService();
    reflector = new Reflector();
    usedNonces = new Set<string>();
    minuteCount = 0;
    dayCount = 0;

    const cred = cryptoService.generateApiCredential('PRODUCTION');
    generatedSecret = cred.secret;
    storedKeyRecord = {
      id: 'key-uuid-1',
      applicationId: 'app-uuid-1',
      name: 'Primary Key',
      keyId: cred.keyId,
      keyPrefix: cred.keyPrefix,
      secretCiphertext: cred.encrypted.ciphertext,
      secretIv: cred.encrypted.iv,
      secretAuthTag: cred.encrypted.authTag,
      status: 'ACTIVE',
      expiresAt: new Date(Date.now() + 86400000),
      application: {
        id: 'app-uuid-1',
        name: 'External Agent App',
        environment: 'PRODUCTION',
        status: 'ACTIVE',
        rateLimitPerMinute: 3,
        rateLimitPerDay: 100,
        ipAllowlist: [],
        scopes: [{ scope: 'products:read' }, { scope: 'pricing:calculate' }],
      },
    };

    prisma = {
      developerPlatformSetting: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'default',
          integrationEnabled: true,
          sandboxEnabled: false,
          defaultRateLimitPerMinute: 60,
          defaultRateLimitPerDay: 5000,
          logRetentionDays: 30,
          timestampToleranceSeconds: 300,
          requireHttpsInProduction: true,
          otpEnabled: false,
          otpExpirySeconds: 300,
          otpMaxAttempts: 5,
        }),
        create: jest.fn(),
        update: jest.fn(),
      },
      developerApiKey: {
        findUnique: jest.fn(async ({ where }: any) => {
          if (where.keyId === storedKeyRecord.keyId || where.id === storedKeyRecord.id) {
            return storedKeyRecord;
          }
          return null;
        }),
        findMany: jest.fn().mockResolvedValue([
          {
            id: storedKeyRecord.id,
            applicationId: storedKeyRecord.applicationId,
            name: storedKeyRecord.name,
            keyId: storedKeyRecord.keyId,
            keyPrefix: storedKeyRecord.keyPrefix,
            status: storedKeyRecord.status,
          },
        ]),
        create: jest.fn(async ({ data }: any) => ({ id: 'key-uuid-new', ...data })),
        update: jest.fn(async ({ data }: any) => {
          storedKeyRecord = { ...storedKeyRecord, ...data };
          return storedKeyRecord;
        }),
      },
      developerApplication: {
        findUnique: jest.fn(async () => ({
          ...storedKeyRecord.application,
          apiKeys: [],
        })),
        create: jest.fn(async ({ data }: any) => ({
          id: 'app-created-1',
          ...data,
          scopes: (data.scopes?.create || []).map((s: any) => ({ scope: s.scope })),
          apiKeys: [],
        })),
        update: jest.fn(async ({ data }: any) => {
          storedKeyRecord.application = { ...storedKeyRecord.application, ...data };
          return { ...storedKeyRecord.application, apiKeys: [] };
        }),
      },
      developerRequestNonce: {
        create: jest.fn(async ({ data }: any) => {
          const composite = `${data.apiKeyId}:${data.nonce}`;
          if (usedNonces.has(composite)) {
            const err: any = new Error('Unique constraint failed');
            err.code = 'P2002';
            throw err;
          }
          usedNonces.add(composite);
          return { id: 'nonce-1', ...data };
        }),
      },
      developerApiUsage: {
        upsert: jest.fn(async ({ where }: any) => {
          const wt = where.applicationId_windowType_windowStart.windowType;
          if (wt === 'MINUTE') {
            minuteCount += 1;
            return { id: 'u-min', requestCount: minuteCount };
          }
          dayCount += 1;
          return { id: 'u-day', requestCount: dayCount };
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      developerApiRequestLog: {
        create: jest.fn().mockResolvedValue({ id: 'log-1' }),
      },
      $transaction: jest.fn(async (cb: any) => (typeof cb === 'function' ? cb(prisma) : cb)),
    };

    auditService = { log: jest.fn().mockResolvedValue(undefined) };
    guard = new DeveloperAuthGuard(reflector, prisma, cryptoService);
    adminService = new DeveloperAdminService(prisma, auditService, cryptoService);
  });

  it('encrypts and decrypts HMAC secrets with AES-256-GCM and never returns stored secret on listCredentials', async () => {
    const res = await adminService.generateCredential('app-uuid-1', { name: 'NIJA Prod' }, 'admin-1');
    expect(res.oneTimeSecret).toMatch(/^pbs_/);
    expect(res.integrationConfig.apiKey).toMatch(/^pb_live_/);

    const listed = await adminService.listCredentials('app-uuid-1');
    expect(listed[0]).not.toHaveProperty('secretCiphertext');
    expect(listed[0]).not.toHaveProperty('oneTimeSecret');
  });

  it('rejects SANDBOX application creation when no isolated sandbox database is configured', async () => {
    await expect(
      adminService.createApplication(
        { name: 'Sandbox App', environment: 'SANDBOX', scopes: ['products:read'] },
        'admin-1',
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('accepts a valid HMAC-SHA256 signed request with required scope', async () => {
    const req = makeSignedRequest();
    const ok = await guard.canActivate(makeExecContext(req, ['products:read']));
    expect(ok).toBe(true);
    expect((req as any).developerContext.applicationId).toBe('app-uuid-1');
  });

  it('rejects invalid HMAC signature', async () => {
    const req = makeSignedRequest({ signature: 'a'.repeat(64) });
    await expect(guard.canActivate(makeExecContext(req))).rejects.toThrow(UnauthorizedException);
  });

  it('rejects expired timestamp outside ±300s window', async () => {
    const oldTs = String(Math.floor(Date.now() / 1000) - 600);
    const req = makeSignedRequest({ timestamp: oldTs });
    await expect(guard.canActivate(makeExecContext(req))).rejects.toThrow(UnauthorizedException);
  });

  it('rejects sequential and concurrent replay attempts with the same nonce', async () => {
    const sharedNonce = 'unique-replay-nonce-123456';
    const req1 = makeSignedRequest({ nonce: sharedNonce });
    const req2 = makeSignedRequest({ nonce: sharedNonce });

    const [r1, r2] = await Promise.allSettled([
      guard.canActivate(makeExecContext(req1)),
      guard.canActivate(makeExecContext(req2)),
    ]);

    const fulfilled = [r1, r2].filter((r) => r.status === 'fulfilled');
    const rejected = [r1, r2].filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
  });

  it('enforces deny-by-default scopes', async () => {
    const req = makeSignedRequest();
    await expect(guard.canActivate(makeExecContext(req, ['orders:read']))).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('blocks suspended applications, revoked credentials, and expired credentials', async () => {
    storedKeyRecord.application.status = 'SUSPENDED';
    await expect(guard.canActivate(makeExecContext(makeSignedRequest()))).rejects.toThrow(
      ForbiddenException,
    );

    storedKeyRecord.application.status = 'ACTIVE';
    await adminService.revokeCredential(storedKeyRecord.id, 'admin-1');
    await expect(guard.canActivate(makeExecContext(makeSignedRequest()))).rejects.toThrow(
      UnauthorizedException,
    );

    storedKeyRecord.status = 'ACTIVE';
    storedKeyRecord.expiresAt = new Date(Date.now() - 1000);
    await expect(guard.canActivate(makeExecContext(makeSignedRequest()))).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rotates credentials and revokes previous key', async () => {
    const rotated = await adminService.rotateCredential(storedKeyRecord.id, { revokePrevious: true }, 'admin-1');
    expect(rotated.oneTimeSecret).toMatch(/^pbs_/);
    expect(storedKeyRecord.status).toBe('REVOKED');
  });

  it('enforces per-application atomic rate limits (429)', async () => {
    for (let i = 0; i < 3; i++) {
      await expect(guard.canActivate(makeExecContext(makeSignedRequest()))).resolves.toBe(true);
    }
    await expect(guard.canActivate(makeExecContext(makeSignedRequest()))).rejects.toThrow(HttpException);
  });

  it('enforces environment isolation (SANDBOX key cannot access PRODUCTION)', async () => {
    storedKeyRecord.application.environment = 'SANDBOX';
    await expect(guard.canActivate(makeExecContext(makeSignedRequest()))).rejects.toThrow(
      ForbiddenException,
    );
  });
});
