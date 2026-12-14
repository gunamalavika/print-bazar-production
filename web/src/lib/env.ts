/**
 * Print Bazaar 2.0 — Centralized Frontend Environment Validation & URL Normalization
 * Zero legacy Railway fallbacks. Explicit configuration enforced in production.
 */

export class FrontendConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FrontendConfigError';
  }
}

const LEGACY_RAILWAY_PATTERN = /(?:^|\.)railway\.app$/i;
const LOCALHOST_PATTERN = /^(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])$/i;

function isProductionRuntime(): boolean {
  return process.env.NODE_ENV === 'production';
}

function isLocalhostAllowedInCurrentEnv(): boolean {
  if (!isProductionRuntime()) return true;
  if (process.env.VERCEL === '1' || process.env.CI === 'true') return false;
  if (typeof window !== 'undefined') {
    const h = window.location.hostname.toLowerCase();
    return h === 'localhost' || h === '127.0.0.1' || h === '[::1]';
  }
  // Local `next build` / `next start` outside Vercel/CI is permitted unless explicitly disallowed
  return process.env.NEXT_PUBLIC_ALLOW_LOCAL_ORIGIN !== 'false';
}

export function validatePublicHttpUrl(rawValue: string, varName: string): URL {
  const trimmed = rawValue.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new FrontendConfigError(
      `Invalid ${varName}="${trimmed}". Expected an absolute HTTP(S) URL (e.g. https://api.yourdomain.com/api/v1).`,
    );
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new FrontendConfigError(
      `Invalid protocol "${parsed.protocol}" for ${varName}. Only http:// and https:// are supported.`,
    );
  }

  if (LEGACY_RAILWAY_PATTERN.test(parsed.hostname)) {
    throw new FrontendConfigError(
      `${varName} cannot reference obsolete Railway domain "${parsed.hostname}". Configure your AWS EC2 HTTPS origin instead.`,
    );
  }

  if (LOCALHOST_PATTERN.test(parsed.hostname) && !isLocalhostAllowedInCurrentEnv()) {
    throw new FrontendConfigError(
      `${varName}="${trimmed}" points to localhost in a production environment. Configure your public AWS EC2 HTTPS origin.`,
    );
  }

  return parsed;
}

export function stripTrailingApiPrefix(rawUrl: string): string {
  return rawUrl.trim().replace(/\/+$/, '').replace(/(?:\/api\/v1)+$/i, '');
}

export function resolveApiOrigin(rawOverride?: string): string {
  const candidate = (
    rawOverride ||
    process.env.NEXT_PUBLIC_API_URL ||
    process.env.NEXT_PUBLIC_SOCKET_URL ||
    ''
  ).trim();

  if (!candidate) {
    if (isProductionRuntime()) {
      throw new FrontendConfigError(
        'Missing mandatory production configuration: NEXT_PUBLIC_API_URL must be explicitly set (legacy Railway fallback has been removed).',
      );
    }
    return 'http://localhost:4000';
  }

  const parsed = validatePublicHttpUrl(candidate, 'NEXT_PUBLIC_API_URL');
  return stripTrailingApiPrefix(parsed.toString());
}

export function resolveApiBaseUrl(rawOverride?: string): string {
  const candidate = (rawOverride || process.env.NEXT_PUBLIC_API_URL || '').trim();
  if (!candidate) {
    if (isProductionRuntime()) {
      throw new FrontendConfigError(
        'Missing mandatory production configuration: NEXT_PUBLIC_API_URL must be explicitly set (legacy Railway fallback has been removed).',
      );
    }
    return 'http://localhost:4000/api/v1';
  }

  const parsed = validatePublicHttpUrl(candidate, 'NEXT_PUBLIC_API_URL');
  const originAndBasePath = stripTrailingApiPrefix(parsed.toString());
  return `${originAndBasePath}/api/v1`;
}

export function resolveSocketUrl(rawOverride?: string): string {
  const candidate = (
    rawOverride ||
    process.env.NEXT_PUBLIC_SOCKET_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    ''
  ).trim();

  if (!candidate) {
    if (isProductionRuntime()) {
      throw new FrontendConfigError(
        'Missing mandatory production configuration: NEXT_PUBLIC_SOCKET_URL (or NEXT_PUBLIC_API_URL) must be configured in production.',
      );
    }
    return 'http://localhost:4000';
  }

  const varName = process.env.NEXT_PUBLIC_SOCKET_URL ? 'NEXT_PUBLIC_SOCKET_URL' : 'NEXT_PUBLIC_API_URL';
  const parsed = validatePublicHttpUrl(candidate, varName);
  return stripTrailingApiPrefix(parsed.toString());
}

export function resolveSiteUrl(): string | null {
  const raw = (process.env.NEXT_PUBLIC_SITE_URL || '').trim();
  if (!raw) {
    return isProductionRuntime() ? null : 'http://localhost:3000';
  }
  const parsed = validatePublicHttpUrl(raw, 'NEXT_PUBLIC_SITE_URL');
  return parsed.toString().replace(/\/+$/, '');
}

export function resolveRazorpayPublishableKey(): string | null {
  const raw = (process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '').trim();
  if (!raw || /placeholder|replace_with|your_/i.test(raw)) {
    return null;
  }
  return raw;
}
