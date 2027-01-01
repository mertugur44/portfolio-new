import type { NextConfig } from 'next';

const config: NextConfig = {
  devIndicators: false,
  reactStrictMode: true,
  poweredByHeader: false,
  agentRules: false,
  // her dilin kendi kök düzeni var; ortak 404 sayfası bu yüzden app/global-not-found.tsx'te
  experimental: { globalNotFound: true },
  async headers() {
    return [
      {
        source: '/film/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' }],
      },
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        ],
      },
    ];
  },
};

export default config;
