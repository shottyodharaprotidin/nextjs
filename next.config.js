/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  output: 'standalone',
  poweredByHeader: false,
  compress: true,
  serverExternalPackages: ['bangla-date-converter'],

  // ── Image optimisation ────────────────────────────────────────────────────
  images: {
    dangerouslyAllowLocalIP: true,
    remotePatterns: [
      { protocol: 'https', hostname: 'app.shottyodharaprotidin.com', pathname: '/**' },
      { protocol: 'https', hostname: 'shottyodharaprotidin.com', pathname: '/**' },
      { protocol: 'http', hostname: 'localhost', port: '1337', pathname: '/**' },
    ],
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 86400,          // 24 h — images don't change often
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [64, 128, 256, 384, 512],
  },

  // ── Aggressive HTTP caching for static assets ─────────────────────────────
  async headers() {
    return [
      {
        source: '/_next/static/(.*)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        source: '/_next/image(.*)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
        ],
      },
      {
        source: '/assets/(.*)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' },
        ],
      },
      {
        // API proxy — short cache, allow stale-while-revalidate
        source: '/api/(.*)',
        headers: [
          { key: 'Cache-Control', value: 'public, s-maxage=60, stale-while-revalidate=300' },
        ],
      },
    ];
  },

  // ── Webpack: keep jQuery working but tree-shake everything else ───────────
  webpack(config, { isServer }) {
    if (!isServer) {
      // Make jQuery available globally (required by owl-carousel)
      const webpack = require('webpack');
      config.plugins.push(
        new webpack.ProvidePlugin({ $: 'jquery', jQuery: 'jquery' })
      );
    }
    return config;
  },
};

module.exports = nextConfig;
