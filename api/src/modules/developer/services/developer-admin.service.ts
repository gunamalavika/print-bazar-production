import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { DeveloperCryptoService } from '../security/developer-crypto.service';
import {
  CreateDeveloperApplicationDto,
  UpdateDeveloperApplicationDto,
  GenerateDeveloperCredentialDto,
  RotateDeveloperCredentialDto,
  UpdateDeveloperSettingsDto,
} from '../dto/developer-admin.dto';
import {
  DEVELOPER_API_SCOPES,
  DEVELOPER_SCOPE_DESCRIPTIONS,
  resolveDeveloperApiBaseUrl,
} from '../constants/developer-scopes';

@Injectable()
export class DeveloperAdminService {
  private static readonly SETTING_ID = 'default';

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly cryptoService: DeveloperCryptoService,
  ) {}

  private isSandboxIsolationAvailable(): boolean {
    return Boolean(
      process.env.DEVELOPER_SANDBOX_ENABLED === 'true' &&
        (process.env.SANDBOX_DATABASE_URL || '').trim().length > 0,
    );
  }

  async getSettings() {
    let setting = await this.prisma.developerPlatformSetting.findUnique({
      where: { id: DeveloperAdminService.SETTING_ID },
    });

    if (!setting) {
      setting = await this.prisma.developerPlatformSetting.create({
        data: {
          id: DeveloperAdminService.SETTING_ID,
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
        },
      });
    }

    const baseInfo = resolveDeveloperApiBaseUrl();
    const otpProvider = (process.env.OTP_DELIVERY_PROVIDER || 'none').toLowerCase();

    return {
      ...setting,
      sandboxIsolationAvailable: this.isSandboxIsolationAvailable(),
      otpProviderConfigured: otpProvider !== 'none' && otpProvider !== '',
      otpProvider,
      apiBaseUrl: baseInfo.apiBaseUrl,
      apiBaseUrlConfigured: baseInfo.isConfigured,
    };
  }

  async updateSettings(dto: UpdateDeveloperSettingsDto, actorId?: string) {
    if (dto.sandboxEnabled === true && !this.isSandboxIsolationAvailable()) {
      throw new BadRequestException(
        'Sandbox cannot be enabled without an isolated sandbox database (set DEVELOPER_SANDBOX_ENABLED=true and SANDBOX_DATABASE_URL).',
      );
    }

    const existing = await this.getSettings();
    const updated = await this.prisma.developerPlatformSetting.update({
      where: { id: DeveloperAdminService.SETTING_ID },
      data: {
        ...(dto.integrationEnabled !== undefined ? { integrationEnabled: dto.integrationEnabled } : {}),
        ...(dto.sandboxEnabled !== undefined ? { sandboxEnabled: dto.sandboxEnabled } : {}),
        ...(dto.defaultRateLimitPerMinute !== undefined
          ? { defaultRateLimitPerMinute: dto.defaultRateLimitPerMinute }
          : {}),
        ...(dto.defaultRateLimitPerDay !== undefined ? { defaultRateLimitPerDay: dto.defaultRateLimitPerDay } : {}),
        ...(dto.logRetentionDays !== undefined ? { logRetentionDays: dto.logRetentionDays } : {}),
        ...(dto.timestampToleranceSeconds !== undefined
          ? { timestampToleranceSeconds: dto.timestampToleranceSeconds }
          : {}),
        ...(dto.requireHttpsInProduction !== undefined
          ? { requireHttpsInProduction: dto.requireHttpsInProduction }
          : {}),
        ...(dto.otpEnabled !== undefined ? { otpEnabled: dto.otpEnabled } : {}),
        ...(dto.otpExpirySeconds !== undefined ? { otpExpirySeconds: dto.otpExpirySeconds } : {}),
        ...(dto.otpMaxAttempts !== undefined ? { otpMaxAttempts: dto.otpMaxAttempts } : {}),
        updatedById: actorId || null,
      },
    });

    await this.auditService.log({
      actorId,
      action: 'UPDATE_DEVELOPER_SETTINGS',
      entity: 'DeveloperPlatformSetting',
      entityId: updated.id,
      previousState: { integrationEnabled: existing.integrationEnabled, logRetentionDays: existing.logRetentionDays },
      newState: dto,
    });

    return this.getSettings();
  }

  async getOverview() {
    const now = new Date();
    const since24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const [
      totalApps,
      activeApps,
      suspendedApps,
      activeKeys,
      totalRequests24h,
      errorRequests24h,
      rateLimitHits24h,
      latencyAgg,
      recentLogs,
      settings,
    ] = await Promise.all([
      this.prisma.developerApplication.count(),
      this.prisma.developerApplication.count({ where: { status: 'ACTIVE' } }),
      this.prisma.developerApplication.count({ where: { status: 'SUSPENDED' } }),
      this.prisma.developerApiKey.count({ where: { status: 'ACTIVE' } }),
      this.prisma.developerApiRequestLog.count({ where: { createdAt: { gte: since24h } } }),
      this.prisma.developerApiRequestLog.count({
        where: { createdAt: { gte: since24h }, httpStatus: { gte: 400 } },
      }),
      this.prisma.developerApiRequestLog.count({
        where: { createdAt: { gte: since24h }, httpStatus: 429 },
      }),
      this.prisma.developerApiRequestLog.aggregate({
        where: { createdAt: { gte: since24h } },
        _avg: { latencyMs: true },
        _max: { latencyMs: true },
      }),
      this.prisma.developerApiRequestLog.findMany({
        take: 15,
        orderBy: { createdAt: 'desc' },
        include: {
          application: { select: { id: true, name: true, environment: true } },
          apiKey: { select: { id: true, keyPrefix: true, name: true } },
        },
      }),
      this.getSettings(),
    ]);

    const errorRatePercent =
      totalRequests24h > 0 ? Math.round((errorRequests24h / totalRequests24h) * 10000) / 100 : 0;

    return {
      apiStatus: settings.integrationEnabled ? 'OPERATIONAL' : 'DISABLED',
      apiBaseUrl: settings.apiBaseUrl,
      apiVersion: '1.0.0',
      metrics: {
        totalApplications: totalApps,
        activeApplications: activeApps,
        suspendedApplications: suspendedApps,
        activeCredentials: activeKeys,
        requestsLast24h: totalRequests24h,
        errorsLast24h: errorRequests24h,
        rateLimitHitsLast24h: rateLimitHits24h,
        errorRatePercent,
        avgLatencyMs: Math.round(Number(latencyAgg._avg?.latencyMs || 0)),
        maxLatencyMs: Math.round(Number(latencyAgg._max?.latencyMs || 0)),
      },
      sandboxIsolationAvailable: settings.sandboxIsolationAvailable,
      otpProviderConfigured: settings.otpProviderConfigured,
      recentActivity: recentLogs,
      availableScopes: DEVELOPER_API_SCOPES.map((scope) => ({
        scope,
        description: DEVELOPER_SCOPE_DESCRIPTIONS[scope],
      })),
      serverTime: now.toISOString(),
    };
  }

  async listApplications() {
    const apps = await this.prisma.developerApplication.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        scopes: { select: { scope: true } },
        apiKeys: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            name: true,
            keyId: true,
            keyPrefix: true,
            status: true,
            expiresAt: true,
            revokedAt: true,
            lastUsedAt: true,
            createdAt: true,
          },
        },
        _count: {
          select: { requestLogs: true },
        },
      },
    });

    return apps.map((app) => ({
      ...app,
      scopes: app.scopes.map((s) => s.scope),
      totalRequests: app._count.requestLogs,
    }));
  }

  async getApplication(id: string) {
    const app = await this.prisma.developerApplication.findUnique({
      where: { id },
      include: {
        scopes: { select: { scope: true } },
        apiKeys: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            name: true,
            keyId: true,
            keyPrefix: true,
            status: true,
            expiresAt: true,
            revokedAt: true,
            lastUsedAt: true,
            createdAt: true,
          },
        },
      },
    });
    if (!app) {
      throw new NotFoundException(`Developer application '${id}' not found`);
    }
    return {
      ...app,
      scopes: app.scopes.map((s) => s.scope),
    };
  }

  async createApplication(dto: CreateDeveloperApplicationDto, actorId?: string) {
    const env = dto.environment || 'PRODUCTION';
    if (env === 'SANDBOX' && !this.isSandboxIsolationAvailable()) {
      throw new ForbiddenException(
        'Sandbox credential creation is disabled until an isolated non-production sandbox database is configured.',
      );
    }

    const settings = await this.getSettings();
    const cleanedIps = (dto.ipAllowlist || []).map((ip) => ip.trim()).filter(Boolean);

    const created = await this.prisma.developerApplication.create({
      data: {
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        environment: env,
        status: 'ACTIVE',
        rateLimitPerMinute: dto.rateLimitPerMinute ?? settings.defaultRateLimitPerMinute,
        rateLimitPerDay: dto.rateLimitPerDay ?? settings.defaultRateLimitPerDay,
        ipAllowlist: cleanedIps,
        createdById: actorId || null,
        scopes: {
          create: (dto.scopes || []).map((scope) => ({ scope })),
        },
      },
      include: {
        scopes: { select: { scope: true } },
        apiKeys: {
          select: {
            id: true,
            name: true,
            keyId: true,
            keyPrefix: true,
            status: true,
            expiresAt: true,
            createdAt: true,
          },
        },
      },
    });

    await this.auditService.log({
      actorId,
      action: 'CREATE_DEVELOPER_APPLICATION',
      entity: 'DeveloperApplication',
      entityId: created.id,
      newState: { name: created.name, environment: created.environment, scopes: dto.scopes },
    });

    return {
      ...created,
      scopes: created.scopes.map((s) => s.scope),
    };
  }

  async updateApplication(id: string, dto: UpdateDeveloperApplicationDto, actorId?: string) {
    const existing = await this.getApplication(id);
    const cleanedIps =
      dto.ipAllowlist !== undefined
        ? dto.ipAllowlist.map((ip) => ip.trim()).filter(Boolean)
        : undefined;

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.scopes !== undefined) {
        await tx.developerApiScope.deleteMany({ where: { applicationId: id } });
        if (dto.scopes.length > 0) {
          await tx.developerApiScope.createMany({
            data: dto.scopes.map((scope) => ({ applicationId: id, scope })),
          });
        }
      }

      if (dto.status === 'REVOKED') {
        await tx.developerApiKey.updateMany({
          where: { applicationId: id, status: 'ACTIVE' },
          data: { status: 'REVOKED', revokedAt: new Date() },
        });
      }

      return tx.developerApplication.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.description !== undefined ? { description: dto.description?.trim() || null } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.rateLimitPerMinute !== undefined ? { rateLimitPerMinute: dto.rateLimitPerMinute } : {}),
          ...(dto.rateLimitPerDay !== undefined ? { rateLimitPerDay: dto.rateLimitPerDay } : {}),
          ...(cleanedIps !== undefined ? { ipAllowlist: cleanedIps } : {}),
        },
        include: {
          scopes: { select: { scope: true } },
          apiKeys: {
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              name: true,
              keyId: true,
              keyPrefix: true,
              status: true,
              expiresAt: true,
              revokedAt: true,
              lastUsedAt: true,
              createdAt: true,
            },
          },
        },
      });
    });

    await this.auditService.log({
      actorId,
      action: 'UPDATE_DEVELOPER_APPLICATION',
      entity: 'DeveloperApplication',
      entityId: id,
      previousState: { status: existing.status, scopes: existing.scopes },
      newState: dto,
    });

    return {
      ...updated,
      scopes: updated.scopes.map((s) => s.scope),
    };
  }

  async suspendApplication(id: string, actorId?: string) {
    return this.updateApplication(id, { status: 'SUSPENDED' }, actorId);
  }

  async activateApplication(id: string, actorId?: string) {
    const existing = await this.getApplication(id);
    if (existing.status === 'REVOKED') {
      throw new BadRequestException('A revoked application cannot be reactivated. Create a new application instead.');
    }
    return this.updateApplication(id, { status: 'ACTIVE' }, actorId);
  }

  async revokeApplication(id: string, actorId?: string) {
    return this.updateApplication(id, { status: 'REVOKED' }, actorId);
  }

  /**
   * Generates a new API Key & Secret pair.
   * The plaintext secret is returned ONCE in this response and NEVER retrievable again.
   */
  async generateCredential(applicationId: string, dto: GenerateDeveloperCredentialDto, actorId?: string) {
    const app = await this.getApplication(applicationId);
    if (app.status !== 'ACTIVE') {
      throw new BadRequestException(`Cannot generate credentials for a ${app.status.toLowerCase()} application.`);
    }
    if (app.environment === 'SANDBOX' && !this.isSandboxIsolationAvailable()) {
      throw new ForbiddenException('Sandbox credential creation is disabled.');
    }

    const generated = this.cryptoService.generateApiCredential(app.environment);
    const expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : null;
    if (expiresAt && expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException('Credential expiration must be in the future.');
    }

    const record = await this.prisma.developerApiKey.create({
      data: {
        applicationId: app.id,
        name: dto.name?.trim() || 'API Credential',
        keyId: generated.keyId,
        keyPrefix: generated.keyPrefix,
        secretCiphertext: generated.encrypted.ciphertext,
        secretIv: generated.encrypted.iv,
        secretAuthTag: generated.encrypted.authTag,
        status: 'ACTIVE',
        expiresAt,
        createdById: actorId || null,
      },
      select: {
        id: true,
        applicationId: true,
        name: true,
        keyId: true,
        keyPrefix: true,
        status: true,
        expiresAt: true,
        createdAt: true,
      },
    });

    await this.auditService.log({
      actorId,
      action: 'GENERATE_DEVELOPER_CREDENTIAL',
      entity: 'DeveloperApiKey',
      entityId: record.id,
      newState: { applicationId: app.id, keyPrefix: record.keyPrefix, expiresAt: record.expiresAt },
    });

    const { apiBaseUrl } = resolveDeveloperApiBaseUrl();

    return {
      credential: record,
      oneTimeSecret: generated.secret,
      integrationConfig: {
        apiBaseUrl: `${apiBaseUrl}/developer`,
        apiKey: generated.keyId,
        apiSecret: generated.secret,
      },
      notice: 'Store this API Secret securely now. It will never be displayed again.',
    };
  }

  async listCredentials(applicationId?: string) {
    return this.prisma.developerApiKey.findMany({
      where: applicationId ? { applicationId } : {},
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        applicationId: true,
        name: true,
        keyId: true,
        keyPrefix: true,
        status: true,
        expiresAt: true,
        revokedAt: true,
        lastUsedAt: true,
        createdAt: true,
        application: {
          select: { id: true, name: true, environment: true, status: true },
        },
      },
    });
  }

  async rotateCredential(credentialId: string, dto: RotateDeveloperCredentialDto, actorId?: string) {
    const existing = await this.prisma.developerApiKey.findUnique({
      where: { id: credentialId },
      include: { application: true },
    });
    if (!existing) {
      throw new NotFoundException(`Credential '${credentialId}' not found`);
    }
    if (existing.application.status !== 'ACTIVE') {
      throw new BadRequestException('Cannot rotate credentials for an inactive application.');
    }

    const generated = this.cryptoService.generateApiCredential(existing.application.environment);
    const expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : existing.expiresAt;
    const revokePrevious = dto.revokePrevious !== false;

    const newKey = await this.prisma.$transaction(async (tx) => {
      await tx.developerApiKey.update({
        where: { id: existing.id },
        data: {
          status: revokePrevious ? 'REVOKED' : 'ROTATED',
          revokedAt: revokePrevious ? new Date() : null,
        },
      });

      return tx.developerApiKey.create({
        data: {
          applicationId: existing.applicationId,
          name: `${existing.name} (Rotated)`,
          keyId: generated.keyId,
          keyPrefix: generated.keyPrefix,
          secretCiphertext: generated.encrypted.ciphertext,
          secretIv: generated.encrypted.iv,
          secretAuthTag: generated.encrypted.authTag,
          status: 'ACTIVE',
          expiresAt,
          createdById: actorId || null,
        },
        select: {
          id: true,
          applicationId: true,
          name: true,
          keyId: true,
          keyPrefix: true,
          status: true,
          expiresAt: true,
          createdAt: true,
        },
      });
    });

    await this.auditService.log({
      actorId,
      action: 'ROTATE_DEVELOPER_CREDENTIAL',
      entity: 'DeveloperApiKey',
      entityId: newKey.id,
      previousState: { previousKeyId: existing.id, previousKeyPrefix: existing.keyPrefix },
      newState: { newKeyPrefix: newKey.keyPrefix, revokedPrevious: revokePrevious },
    });

    const { apiBaseUrl } = resolveDeveloperApiBaseUrl();

    return {
      credential: newKey,
      previousCredentialId: existing.id,
      oneTimeSecret: generated.secret,
      integrationConfig: {
        apiBaseUrl: `${apiBaseUrl}/developer`,
        apiKey: generated.keyId,
        apiSecret: generated.secret,
      },
      notice: 'Store this rotated API Secret securely now. It will never be displayed again.',
    };
  }

  async revokeCredential(credentialId: string, actorId?: string) {
    const existing = await this.prisma.developerApiKey.findUnique({ where: { id: credentialId } });
    if (!existing) {
      throw new NotFoundException(`Credential '${credentialId}' not found`);
    }

    const revoked = await this.prisma.developerApiKey.update({
      where: { id: credentialId },
      data: {
        status: 'REVOKED',
        revokedAt: new Date(),
      },
      select: {
        id: true,
        applicationId: true,
        name: true,
        keyId: true,
        keyPrefix: true,
        status: true,
        revokedAt: true,
      },
    });

    await this.auditService.log({
      actorId,
      action: 'REVOKE_DEVELOPER_CREDENTIAL',
      entity: 'DeveloperApiKey',
      entityId: revoked.id,
      newState: { status: 'REVOKED', keyPrefix: revoked.keyPrefix },
    });

    return revoked;
  }

  async listRequestLogs(filters: {
    applicationId?: string;
    endpoint?: string;
    httpStatus?: number;
    requestId?: string;
    from?: string;
    to?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(filters.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(filters.limit) || 25));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (filters.applicationId) where.applicationId = filters.applicationId;
    if (filters.endpoint) where.path = { contains: filters.endpoint, mode: 'insensitive' };
    if (filters.httpStatus) where.httpStatus = Number(filters.httpStatus);
    if (filters.requestId) where.requestId = { contains: filters.requestId, mode: 'insensitive' };
    if (filters.from || filters.to) {
      where.createdAt = {};
      if (filters.from) where.createdAt.gte = new Date(filters.from);
      if (filters.to) where.createdAt.lte = new Date(filters.to);
    }

    const [data, total] = await Promise.all([
      this.prisma.developerApiRequestLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          application: { select: { id: true, name: true, environment: true } },
          apiKey: { select: { id: true, keyPrefix: true, name: true } },
        },
      }),
      this.prisma.developerApiRequestLog.count({ where }),
    ]);

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Bounded cleanup for expired nonces, OTP challenges, customer read sessions, and retained logs.
   */
  async runBoundedCleanup() {
    const now = new Date();
    const settings = await this.getSettings();
    const logCutoff = new Date(now.getTime() - settings.logRetentionDays * 24 * 60 * 60 * 1000);

    const [nonces, challenges, sessions, logs] = await Promise.all([
      this.prisma.developerRequestNonce.deleteMany({ where: { expiresAt: { lt: now } } }),
      this.prisma.customerVerificationChallenge.deleteMany({ where: { expiresAt: { lt: now } } }),
      this.prisma.customerReadSession.deleteMany({ where: { expiresAt: { lt: now } } }),
      this.prisma.developerApiRequestLog.deleteMany({ where: { createdAt: { lt: logCutoff } } }),
    ]);

    return {
      cleanedAt: now.toISOString(),
      deletedNonces: nonces.count,
      deletedChallenges: challenges.count,
      deletedSessions: sessions.count,
      deletedLogs: logs.count,
    };
  }
}
