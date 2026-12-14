import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';
import { DeveloperCryptoService } from './developer-crypto.service';
import {
  DEVELOPER_SCOPES_KEY,
  DEVELOPER_OPERATION_KEY,
  AuthenticatedDeveloperContext,
} from './developer-decorators';
import { DeveloperApiScopeName } from '../constants/developer-scopes';
import * as crypto from 'crypto';

@Injectable()
export class DeveloperAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    private readonly cryptoService: DeveloperCryptoService,
  ) {}

  private extractClientIp(req: any): string {
    // Express `trust proxy: 1` resolves `req.ip` from the immediate Nginx hop;
    // never read raw client-controlled `x-forwarded-for` first elements.
    return String(req.ip || req.socket?.remoteAddress || '').replace(/^::ffff:/i, '').trim();
  }

  private isHttpsRequest(req: any): boolean {
    if (req.secure === true) return true;
    const proto = String(req.headers?.['x-forwarded-proto'] || '').toLowerCase();
    return proto === 'https';
  }

  private async logAuthFailure(
    req: any,
    requestId: string,
    operation: string,
    status: number,
    errorCode: string,
    applicationId?: string,
    apiKeyId?: string,
  ): Promise<void> {
    try {
      await this.prisma.developerApiRequestLog.create({
        data: {
          requestId,
          applicationId: applicationId || null,
          apiKeyId: apiKeyId || null,
          operation,
          method: req.method || 'GET',
          path: (req.originalUrl || req.url || '/').split('?')[0],
          httpStatus: status,
          latencyMs: 0,
          errorCode,
          ipAddress: this.extractClientIp(req) || null,
        },
      });
    } catch {
      // Never block error response on telemetry logging failure
    }
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const requestId =
      (typeof req.headers?.['x-request-id'] === 'string' && req.headers['x-request-id'].trim()) ||
      `req_${crypto.randomUUID().replace(/-/g, '')}`;
    req.developerRequestId = requestId;

    const operation =
      this.reflector.getAllAndOverride<string>(DEVELOPER_OPERATION_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) || `${req.method} ${(req.originalUrl || req.url || '').split('?')[0]}`;

    // 1. Check platform settings
    const settings = await this.prisma.developerPlatformSetting
      .findUnique({ where: { id: 'default' } })
      .catch(() => null);

    if (settings && settings.integrationEnabled === false) {
      await this.logAuthFailure(req, requestId, operation, 503, 'DEVELOPER_PLATFORM_DISABLED');
      throw new ServiceUnavailableException({
        code: 'DEVELOPER_PLATFORM_DISABLED',
        message: 'Developer Platform integrations are currently disabled by administrator policy.',
        requestId,
      });
    }

    // 2. Enforce HTTPS-only in production
    const requireHttps = settings ? settings.requireHttpsInProduction : true;
    if (process.env.NODE_ENV === 'production' && requireHttps && !this.isHttpsRequest(req)) {
      await this.logAuthFailure(req, requestId, operation, 403, 'HTTPS_REQUIRED');
      throw new ForbiddenException({
        code: 'HTTPS_REQUIRED',
        message: 'HTTPS is strictly required for production Developer API requests.',
        requestId,
      });
    }

    // 3. Extract required HMAC headers
    const apiKeyHeader = String(req.headers?.['x-api-key'] || '').trim();
    const timestampHeader = String(req.headers?.['x-timestamp'] || '').trim();
    const nonceHeader = String(req.headers?.['x-nonce'] || '').trim();
    const signatureHeader = String(req.headers?.['x-signature'] || '').trim();

    if (!apiKeyHeader || !timestampHeader || !nonceHeader || !signatureHeader) {
      await this.logAuthFailure(req, requestId, operation, 401, 'MISSING_AUTH_HEADERS');
      throw new UnauthorizedException({
        code: 'MISSING_AUTH_HEADERS',
        message: 'Missing required authentication headers: X-API-Key, X-Timestamp, X-Nonce, and X-Signature are required.',
        requestId,
      });
    }

    if (nonceHeader.length < 12 || nonceHeader.length > 128) {
      await this.logAuthFailure(req, requestId, operation, 401, 'INVALID_NONCE');
      throw new UnauthorizedException({
        code: 'INVALID_NONCE',
        message: 'X-Nonce must be between 12 and 128 characters.',
        requestId,
      });
    }

    // 4. Validate timestamp window
    const timestampSec = Number(timestampHeader);
    const toleranceSec = settings?.timestampToleranceSeconds || 300;
    const nowSec = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(timestampSec) || Math.abs(nowSec - timestampSec) > toleranceSec) {
      await this.logAuthFailure(req, requestId, operation, 401, 'TIMESTAMP_EXPIRED');
      throw new UnauthorizedException({
        code: 'TIMESTAMP_EXPIRED',
        message: `X-Timestamp is invalid or outside the allowed ±${toleranceSec}s window.`,
        requestId,
      });
    }

    // 5. Lookup credential & application
    const apiKeyRecord = await this.prisma.developerApiKey.findUnique({
      where: { keyId: apiKeyHeader },
      include: {
        application: {
          include: {
            scopes: true,
          },
        },
      },
    });

    if (!apiKeyRecord || !apiKeyRecord.application) {
      await this.logAuthFailure(req, requestId, operation, 401, 'INVALID_API_KEY');
      throw new UnauthorizedException({
        code: 'INVALID_API_KEY',
        message: 'Invalid API key.',
        requestId,
      });
    }

    const app = apiKeyRecord.application;

    // 6. Enforce genuine environment isolation (Sandbox keys cannot access production)
    const runtimeEnv = (process.env.DEVELOPER_RUNTIME_ENVIRONMENT || 'PRODUCTION').toUpperCase();
    if (app.environment !== runtimeEnv) {
      await this.logAuthFailure(req, requestId, operation, 403, 'ENVIRONMENT_MISMATCH', app.id, apiKeyRecord.id);
      throw new ForbiddenException({
        code: 'ENVIRONMENT_MISMATCH',
        message: `${app.environment} credentials are not authorized to access the ${runtimeEnv} environment.`,
        requestId,
      });
    }

    // 7. Check application & key status and expiration
    if (app.status !== 'ACTIVE') {
      await this.logAuthFailure(req, requestId, operation, 403, `APPLICATION_${app.status}`, app.id, apiKeyRecord.id);
      throw new ForbiddenException({
        code: `APPLICATION_${app.status}`,
        message: `Developer application is ${app.status.toLowerCase()}.`,
        requestId,
      });
    }

    if (apiKeyRecord.status !== 'ACTIVE') {
      await this.logAuthFailure(req, requestId, operation, 401, `CREDENTIAL_${apiKeyRecord.status}`, app.id, apiKeyRecord.id);
      throw new UnauthorizedException({
        code: `CREDENTIAL_${apiKeyRecord.status}`,
        message: `API credential has been ${apiKeyRecord.status.toLowerCase()}.`,
        requestId,
      });
    }

    if (apiKeyRecord.expiresAt && apiKeyRecord.expiresAt.getTime() <= Date.now()) {
      await this.logAuthFailure(req, requestId, operation, 401, 'CREDENTIAL_EXPIRED', app.id, apiKeyRecord.id);
      throw new UnauthorizedException({
        code: 'CREDENTIAL_EXPIRED',
        message: 'API credential has expired. Please rotate credentials in the Developer Portal.',
        requestId,
      });
    }

    // 8. Optional IP allowlist check
    const clientIp = this.extractClientIp(req);
    if (Array.isArray(app.ipAllowlist) && app.ipAllowlist.length > 0) {
      const normalizedIp = clientIp.replace(/^::ffff:/, '');
      const allowed = app.ipAllowlist.some((entry) => entry.trim().replace(/^::ffff:/, '') === normalizedIp);
      if (!allowed) {
        await this.logAuthFailure(req, requestId, operation, 403, 'IP_NOT_ALLOWED', app.id, apiKeyRecord.id);
        throw new ForbiddenException({
          code: 'IP_NOT_ALLOWED',
          message: 'Client IP address is not in the application allowlist.',
          requestId,
        });
      }
    }

    // 9. Verify HMAC-SHA256 signature with timing-safe comparison
    const decryptedSecret = this.cryptoService.decryptSecret({
      ciphertext: apiKeyRecord.secretCiphertext,
      iv: apiKeyRecord.secretIv,
      authTag: apiKeyRecord.secretAuthTag,
    });

    const fullUrl = req.originalUrl || req.url || '/';
    const [pathPart, queryPart] = fullUrl.split('?');
    const rawBody: Buffer | string =
      req.rawBody !== undefined
        ? req.rawBody
        : req.body && Object.keys(req.body).length > 0
          ? JSON.stringify(req.body)
          : '';

    const canonicalString = this.cryptoService.buildCanonicalString({
      method: req.method || 'GET',
      path: pathPart,
      queryString: queryPart,
      timestamp: timestampHeader,
      nonce: nonceHeader,
      rawBody,
    });

    const isValidSig = this.cryptoService.verifyHmacSignature(
      decryptedSecret,
      canonicalString,
      signatureHeader,
    );

    if (!isValidSig) {
      await this.logAuthFailure(req, requestId, operation, 401, 'INVALID_SIGNATURE', app.id, apiKeyRecord.id);
      throw new UnauthorizedException({
        code: 'INVALID_SIGNATURE',
        message: 'HMAC-SHA256 request signature verification failed.',
        requestId,
      });
    }

    // 10. Atomic Replay Protection (Unique constraint on (apiKeyId, nonce) across concurrent instances)
    const nonceExpiry = new Date((nowSec + toleranceSec * 2) * 1000);
    try {
      await this.prisma.developerRequestNonce.create({
        data: {
          apiKeyId: apiKeyRecord.id,
          nonce: nonceHeader,
          expiresAt: nonceExpiry,
        },
      });
    } catch (err: any) {
      if (err?.code === 'P2002' || String(err?.message || '').toLowerCase().includes('unique')) {
        await this.logAuthFailure(req, requestId, operation, 401, 'REPLAY_DETECTED', app.id, apiKeyRecord.id);
        throw new UnauthorizedException({
          code: 'REPLAY_DETECTED',
          message: 'Request nonce has already been used (replay rejected).',
          requestId,
        });
      }
      throw err;
    }

    // 11. Atomic Per-Application Rate Limiting (Minute & Day windows)
    await this.enforceAtomicRateLimit(app, req, requestId, operation, apiKeyRecord.id);

    // 12. Deny-by-default Scope Enforcement
    const requiredScopes =
      this.reflector.getAllAndOverride<DeveloperApiScopeName[]>(DEVELOPER_SCOPES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) || [];

    const grantedScopes = (app.scopes || []).map((s) => s.scope);
    const missingScopes = requiredScopes.filter((s) => !grantedScopes.includes(s));

    if (missingScopes.length > 0) {
      await this.logAuthFailure(req, requestId, operation, 403, 'INSUFFICIENT_SCOPE', app.id, apiKeyRecord.id);
      throw new ForbiddenException({
        code: 'INSUFFICIENT_SCOPE',
        message: `Application lacks required scope(s): ${missingScopes.join(', ')}`,
        missingScopes,
        requestId,
      });
    }

    // 13. Attach authenticated context & asynchronously update lastUsedAt
    const devCtx: AuthenticatedDeveloperContext = {
      requestId,
      applicationId: app.id,
      applicationName: app.name,
      environment: app.environment,
      apiKeyId: apiKeyRecord.id,
      keyId: apiKeyRecord.keyId,
      scopes: grantedScopes,
      rateLimitPerMinute: app.rateLimitPerMinute,
      rateLimitPerDay: app.rateLimitPerDay,
      clientIp,
    };
    req.developerContext = devCtx;

    const now = new Date();
    void this.prisma.developerApiKey
      .update({ where: { id: apiKeyRecord.id }, data: { lastUsedAt: now } })
      .catch(() => {});
    void this.prisma.developerApplication
      .update({ where: { id: app.id }, data: { lastUsedAt: now } })
      .catch(() => {});

    return true;
  }

  private async enforceAtomicRateLimit(
    app: { id: string; rateLimitPerMinute: number; rateLimitPerDay: number },
    req: any,
    requestId: string,
    operation: string,
    apiKeyId: string,
  ): Promise<void> {
    const now = new Date();
    const minuteStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), now.getUTCHours(), now.getUTCMinutes(), 0, 0),
    );
    const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0));

    const minuteUsage = await this.prisma.developerApiUsage.upsert({
      where: {
        applicationId_windowType_windowStart: {
          applicationId: app.id,
          windowType: 'MINUTE',
          windowStart: minuteStart,
        },
      },
      create: {
        applicationId: app.id,
        windowType: 'MINUTE',
        windowStart: minuteStart,
        requestCount: 1,
      },
      update: {
        requestCount: { increment: 1 },
      },
    });

    if (minuteUsage.requestCount > app.rateLimitPerMinute) {
      await this.prisma.developerApiUsage
        .update({
          where: { id: minuteUsage.id },
          data: { rateLimitHits: { increment: 1 }, errorCount: { increment: 1 } },
        })
        .catch(() => {});
      await this.logAuthFailure(req, requestId, operation, 429, 'RATE_LIMIT_EXCEEDED_MINUTE', app.id, apiKeyId);
      throw new HttpException(
        {
          code: 'RATE_LIMIT_EXCEEDED',
          message: `Per-minute rate limit (${app.rateLimitPerMinute} req/min) exceeded.`,
          retryAfterSeconds: 60 - now.getUTCSeconds(),
          requestId,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const dayUsage = await this.prisma.developerApiUsage.upsert({
      where: {
        applicationId_windowType_windowStart: {
          applicationId: app.id,
          windowType: 'DAY',
          windowStart: dayStart,
        },
      },
      create: {
        applicationId: app.id,
        windowType: 'DAY',
        windowStart: dayStart,
        requestCount: 1,
      },
      update: {
        requestCount: { increment: 1 },
      },
    });

    if (dayUsage.requestCount > app.rateLimitPerDay) {
      await this.prisma.developerApiUsage
        .update({
          where: { id: dayUsage.id },
          data: { rateLimitHits: { increment: 1 }, errorCount: { increment: 1 } },
        })
        .catch(() => {});
      await this.logAuthFailure(req, requestId, operation, 429, 'RATE_LIMIT_EXCEEDED_DAY', app.id, apiKeyId);
      throw new HttpException(
        {
          code: 'RATE_LIMIT_EXCEEDED',
          message: `Daily rate limit (${app.rateLimitPerDay} req/day) exceeded.`,
          requestId,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
}
