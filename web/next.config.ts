import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: 'localhost',
      },
    ],
  },
  async redirects() {
    return [
      { source: '/admin/qc', destination: '/qc/inspection', permanent: true },
      { source: '/qc', destination: '/qc/inspection', permanent: true },
      { source: '/admin/production/job-card/:path*', destination: '/production/job-card/:path*', permanent: true },
      { source: '/admin/production', destination: '/production/queue', permanent: true },
      { source: '/production', destination: '/production/queue', permanent: true },
      { source: '/admin/orders/:path*', destination: '/sales/orders/:path*', permanent: true },
      { source: '/orders/:path*', destination: '/sales/orders/:path*', permanent: true },
      { source: '/admin/orders', destination: '/sales/orders', permanent: true },
      { source: '/orders', destination: '/sales/orders', permanent: true },
      { source: '/sales', destination: '/sales/orders', permanent: true },
      { source: '/admin/artwork', destination: '/prepress/artwork', permanent: true },
      { source: '/artwork', destination: '/prepress/artwork', permanent: true },
      { source: '/prepress', destination: '/prepress/artwork', permanent: true },
      { source: '/admin/packing', destination: '/packing/station', permanent: true },
      { source: '/packing', destination: '/packing/station', permanent: true },
      { source: '/admin/dispatch', destination: '/dispatch/manifest', permanent: true },
      { source: '/dispatch', destination: '/dispatch/manifest', permanent: true },
      { source: '/admin/finance', destination: '/finance/payments', permanent: true },
      { source: '/finance', destination: '/finance/payments', permanent: true },
      { source: '/admin/inventory', destination: '/production/inventory', permanent: true },
      { source: '/inventory', destination: '/production/inventory', permanent: true },
    ];
  },
  async rewrites() {
    const isProd = process.env.NODE_ENV === 'production';
    const isVercel = process.env.VERCEL === '1';
    const rawApiUrl = (process.env.NEXT_PUBLIC_API_URL || '').trim();
    const rawSocketUrl = (process.env.NEXT_PUBLIC_SOCKET_URL || '').trim();
    const rawSiteUrl = (process.env.NEXT_PUBLIC_SITE_URL || '').trim();

    for (const [key, val] of [
      ['NEXT_PUBLIC_API_URL', rawApiUrl],
      ['NEXT_PUBLIC_SOCKET_URL', rawSocketUrl],
      ['NEXT_PUBLIC_SITE_URL', rawSiteUrl],
    ] as const) {
      if (!val) continue;
      let parsed: URL;
      try {
        parsed = new URL(val);
      } catch {
        throw new Error(`Invalid ${key}="${val}". Must be an absolute HTTP(S) URL.`);
      }
      if (/\.railway\.app$/i.test(parsed.hostname)) {
        throw new Error(
          `Obsolete Railway URL detected in ${key}="${val}". Configure your AWS EC2 HTTPS origin instead.`,
        );
      }
      if (
        isProd &&
        isVercel &&
        /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])$/i.test(parsed.hostname)
      ) {
        throw new Error(
          `Production Vercel build cannot target localhost (${key}="${val}"). Set the public AWS EC2 HTTPS URL.`,
        );
      }
    }

    if (!rawApiUrl) {
      if (isProd && isVercel) {
        throw new Error(
          'Missing mandatory Vercel production env var: NEXT_PUBLIC_API_URL (legacy Railway fallback has been removed).',
        );
      }
      if (isProd) {
        // Local verification build without NEXT_PUBLIC_API_URL: skip proxy rewrites rather than pointing to Railway
        return [];
      }
    }

    const effectiveApiUrl = rawApiUrl || 'http://localhost:4000/api/v1';
    const apiOrigin = effectiveApiUrl
      .replace(/\/+$/, '')
      .replace(/(?:\/api\/v1)+$/i, '');

    return [
      {
        source: '/api/v1/:path*',
        destination: `${apiOrigin}/api/v1/:path*`,
      },
      {
        source: '/uploads/:path*',
        destination: `${apiOrigin}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;
