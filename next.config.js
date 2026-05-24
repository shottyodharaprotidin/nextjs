/** @type {import('next').NextConfig} */
const isDev = process.env.NODE_ENV !== 'production';

const nextConfig = {
  reactStrictMode: false,
  output: 'standalone',
  poweredByHeader: false,
  compress: true,
  serverExternalPackages: ['bangla-date-converter'],
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'app.shottyodharaprotidin.com' },
      { protocol: 'https', hostname: 'shottyodharaprotidin.com' },
      ...(isDev ? [{ protocol: 'http', hostname: 'localhost' }] : []),
    ],
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 86400,
  },

  async headers() {
    // Compile the CSP from inventoried third-party origins.
    // 'unsafe-inline' + 'unsafe-eval' are required for Next.js 14 App Router
    // (inline RSC payload scripts, hydration). Remove them once a nonce-based
    // CSP middleware is implemented.
    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com https://www.youtube.com",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://app.shottyodharaprotidin.com https://shottyodharaprotidin.com https://i.ytimg.com",
      "font-src 'self' data:",
      "connect-src 'self' https://app.shottyodharaprotidin.com https://api.open-meteo.com https://geocoding-api.open-meteo.com https://nominatim.openstreetmap.org https://ipapi.co https://ipwho.is",
      "frame-src https://www.youtube.com https://www.youtube-nocookie.com https://challenges.cloudflare.com",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; ');

    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy',   value: csp },
          { key: 'X-Content-Type-Options',    value: 'nosniff' },
          { key: 'X-Frame-Options',           value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy',           value: 'strict-origin-when-cross-origin' },
          { key: 'X-DNS-Prefetch-Control',    value: 'on' },
          { key: 'Permissions-Policy',        value: 'camera=(), microphone=(), geolocation=(), payment=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
