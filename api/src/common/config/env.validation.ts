/**
 * Print Bazaar 2.0 — Centralized Backend Environment Validation
 * Validates critical runtime configuration at NestJS startup without logging secrets.
 */

const PLACEHOLDER_PATTERNS = [
  'super_secret_jwt_key',
  'change_in_production',
  'your_secure_random',
  'replace_with',
  'placeholder',
  'rzp_test_placeholder',
  'rzp_webhook_secret_placeholder',
  'yourdomain.com',
];

function isPlaceholder(value: string): boolean {
  const lower = value.trim().toLowerCase();
  return PLACEHOLDER_PATTERNS.some((p) => lower.includes(p));
}

export function isRazorpayConfigured(env: Record<string, any> = process.env): {
  configured: boolean;
  reason?: string;
} {
  const keyId = String(env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = String(env.RAZORPAY_KEY_SECRET || '').trim();

  if (!keyId || !keySecret) {
    return {
      configured: false,
      reason: 'RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are not configured.',
    };
  }

  if (isPlaceholder(keyId) || isPlaceholder(keySecret)) {
    return {
      configured: false,
      reason: 'Razorpay credentials are still set to placeholder values.',
    };
  }

  if (!keyId.startsWith('rzp_test_') && !keyId.startsWith('rzp_live_')) {
    return {
      configured: false,
      reason: 'RAZORPAY_KEY_ID must start with "rzp_test_" or "rzp_live_".',
    };
  }

  return { configured: true };
}

export function validateBackendEnv(rawConfig: Record<string, any>): Record<string, any> {
  const errors: string[] = [];
  const warnings: string[] = [];

  const nodeEnv = String(rawConfig.NODE_ENV || 'development').trim().toLowerCase();
  if (!['development', 'production', 'test'].includes(nodeEnv)) {
    errors.push(`NODE_ENV must be one of development | production | test (received "${nodeEnv}").`);
  }
  const isProd = nodeEnv === 'production';

  // PORT
  const rawPort = rawConfig.PORT !== undefined && rawConfig.PORT !== '' ? Number(rawConfig.PORT) : 4000;
  if (!Number.isInteger(rawPort) || rawPort < 1 || rawPort > 65535) {
    errors.push('PORT must be a valid TCP port integer between 1 and 65535.');
  }

  // DATABASE_URL
  const dbUrl = String(rawConfig.DATABASE_URL || '').trim();
  if (!dbUrl) {
    errors.push('DATABASE_URL is required.');
  } else {
    let parsedDb: URL | null = null;
    try {
      parsedDb = new URL(dbUrl);
    } catch {
      errors.push('DATABASE_URL is malformed and cannot be parsed.');
    }
    if (parsedDb) {
      if (!['postgres:', 'postgresql:'].includes(parsedDb.protocol)) {
        errors.push(`DATABASE_URL must use postgres:// or postgresql:// scheme.`);
      }
      if (isProd) {
        const hostLower = parsedDb.hostname.toLowerCase();
        if (hostLower.includes('rlwy.net') || hostLower.includes('railway')) {
          errors.push('DATABASE_URL in production must not point to obsolete Railway PostgreSQL.');
        }
        if (
          ['localhost', '127.0.0.1', '0.0.0.0'].includes(hostLower) &&
          rawConfig.ALLOW_LOCAL_DB_IN_PRODUCTION !== 'true'
        ) {
          errors.push('DATABASE_URL in production cannot point to localhost without ALLOW_LOCAL_DB_IN_PRODUCTION=true.');
        }
        const sslmode = (parsedDb.searchParams.get('sslmode') || '').toLowerCase();
        if (!sslmode || sslmode === 'disable' || sslmode === 'allow' || sslmode === 'prefer') {
          errors.push(
            'DATABASE_URL in production must enforce TLS (set sslmode=require, verify-ca, or verify-full).',
          );
        } else if (sslmode === 'require') {
          warnings.push(
            'DATABASE_URL uses sslmode=require; prefer sslmode=verify-full with RDS CA bundle where configured.',
          );
        }
      }
    }
  }

  // JWT_SECRET & REFRESH_TOKEN_SECRET
  const jwtSecret = String(rawConfig.JWT_SECRET || '').trim();
  const refreshSecret = String(rawConfig.REFRESH_TOKEN_SECRET || '').trim();
  if (isProd) {
    if (!jwtSecret || jwtSecret.length < 32 || isPlaceholder(jwtSecret)) {
      errors.push('JWT_SECRET must be at least 32 characters and non-placeholder in production.');
    }
    if (refreshSecret && (refreshSecret.length < 32 || isPlaceholder(refreshSecret))) {
      errors.push('REFRESH_TOKEN_SECRET must be at least 32 characters and non-placeholder in production.');
    }
  }

  // CORS_ALLOWED_ORIGINS
  const corsRaw = String(rawConfig.CORS_ALLOWED_ORIGINS || rawConfig.CORS_ORIGIN || '').trim();
  if (isProd) {
    if (!corsRaw) {
      errors.push('CORS_ALLOWED_ORIGINS must be explicitly configured in production.');
    } else {
      const origins = corsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (origins.includes('*')) {
        errors.push('CORS_ALLOWED_ORIGINS cannot contain wildcard "*" in production.');
      }
      for (const origin of origins) {
        try {
          const parsedOrigin = new URL(origin);
          if (!['https:', 'http:'].includes(parsedOrigin.protocol)) {
            errors.push(`CORS origin "${origin}" must use https:// or http://.`);
          }
          if (/\.railway\.app$/i.test(parsedOrigin.hostname)) {
            errors.push(`CORS origin "${origin}" references obsolete Railway domain.`);
          }
        } catch {
          errors.push(`Invalid CORS origin URL "${origin}".`);
        }
      }
    }
  }

  // STORAGE (AWS S3)
  const rawStorageProvider = String(rawConfig.STORAGE_PROVIDER || '').trim().toLowerCase();
  if (rawStorageProvider && rawStorageProvider !== 's3') {
    errors.push(`Unsupported STORAGE_PROVIDER="${rawConfig.STORAGE_PROVIDER}". Only "s3" is permitted.`);
  }
  const requiresS3Config = nodeEnv === 'production' || rawStorageProvider === 's3';
  if (requiresS3Config) {
    if (!String(rawConfig.AWS_REGION || '').trim()) {
      errors.push('AWS_REGION is required for S3 storage.');
    }
    if (!String(rawConfig.AWS_S3_BUCKET || '').trim()) {
      errors.push('AWS_S3_BUCKET is required for S3 storage.');
    }
  }
  const signedExpiryRaw = String(rawConfig.AWS_S3_SIGNED_URL_EXPIRY || '').trim();
  if (signedExpiryRaw) {
    const exp = Number(signedExpiryRaw);
    if (!Number.isInteger(exp) || exp < 60 || exp > 86400) {
      errors.push('AWS_S3_SIGNED_URL_EXPIRY must be an integer between 60 and 86400.');
    }
  }

  // DEVELOPER PLATFORM
  const masterKey = String(rawConfig.DEVELOPER_MASTER_KEY || '').trim();
  if (masterKey) {
    if (!/^[0-9a-fA-F]{64}$/.test(masterKey)) {
      errors.push(
        'DEVELOPER_MASTER_KEY must be exactly 64 hexadecimal characters representing a 32-byte AES-256-GCM key.',
      );
    }
  } else if (isProd) {
    errors.push('DEVELOPER_MASTER_KEY (64 hex chars) is required in production.');
  }

  const devPublicBase = String(rawConfig.DEVELOPER_PUBLIC_API_BASE_URL || '').trim();
  if (devPublicBase) {
    try {
      const parsedApi = new URL(devPublicBase);
      if (/\.railway\.app$/i.test(parsedApi.hostname)) {
        errors.push('DEVELOPER_PUBLIC_API_BASE_URL cannot reference obsolete Railway domain.');
      }
      if (isProd && parsedApi.protocol !== 'https:') {
        errors.push('DEVELOPER_PUBLIC_API_BASE_URL must use https:// in production.');
      }
      if (isProd && /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/i.test(parsedApi.hostname)) {
        errors.push('DEVELOPER_PUBLIC_API_BASE_URL cannot point to localhost in production.');
      }
    } catch {
      errors.push('DEVELOPER_PUBLIC_API_BASE_URL is not a valid URL.');
    }
  } else if (isProd) {
    warnings.push(
      'DEVELOPER_PUBLIC_API_BASE_URL is not set in production; set it to your EC2 HTTPS API origin (e.g. https://api.yourdomain.com/api/v1).',
    );
  }

  // OTP PROVIDER
  const otpProvider = String(rawConfig.OTP_DELIVERY_PROVIDER || 'none').trim().toLowerCase();
  if (!['none', 'twilio', 'msg91', 'whatsapp', 'custom'].includes(otpProvider)) {
    errors.push(
      `Unsupported OTP_DELIVERY_PROVIDER="${otpProvider}". Expected one of none | twilio | msg91 | whatsapp | custom.`,
    );
  }

  // WEBHOOK LOCALHOST BYPASS GUARD
  if (isProd && String(rawConfig.ALLOW_LOCAL_WEBHOOK_TESTING || '').toLowerCase() === 'true') {
    errors.push('ALLOW_LOCAL_WEBHOOK_TESTING=true is strictly forbidden in production.');
  }

  // SWAGGER FLAG VALIDATION
  const swaggerFlag = String(rawConfig.ENABLE_SWAGGER ?? rawConfig.SWAGGER_ENABLED ?? '').trim().toLowerCase();
  if (swaggerFlag && !['true', 'false'].includes(swaggerFlag)) {
    errors.push('ENABLE_SWAGGER / SWAGGER_ENABLED must be "true" or "false" when specified.');
  }

  // RAZORPAY PARTIAL / PLACEHOLDER SAFETY CHECK
  const rzpKey = String(rawConfig.RAZORPAY_KEY_ID || '').trim();
  const rzpSecret = String(rawConfig.RAZORPAY_KEY_SECRET || '').trim();
  if ((rzpKey && !rzpSecret) || (!rzpKey && rzpSecret)) {
    errors.push('Both RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be set together when configuring Razorpay.');
  }
  if (isProd && String(rawConfig.RAZORPAY_ENABLED || '').toLowerCase() === 'true') {
    const rzpState = isRazorpayConfigured(rawConfig);
    if (!rzpState.configured) {
      errors.push(`RAZORPAY_ENABLED=true but Razorpay is misconfigured: ${rzpState.reason}`);
    }
    const webhookSecret = String(rawConfig.RAZORPAY_WEBHOOK_SECRET || '').trim();
    if (!webhookSecret || isPlaceholder(webhookSecret)) {
      errors.push('RAZORPAY_WEBHOOK_SECRET must be a non-placeholder secret when RAZORPAY_ENABLED=true in production.');
    }
  }

  for (const w of warnings) {
    // Emit safe warning without printing any credential or connection string values
    console.warn(`[EnvValidation WARNING] ${w}`);
  }

  if (errors.length > 0) {
    throw new Error(`Startup configuration validation failed:\n - ${errors.join('\n - ')}`);
  }

  return rawConfig;
}
