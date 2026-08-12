/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  images: { unoptimized: true },
  // cPanel runs `npm run typecheck` as a separate guarded deployment step.
  // Skipping Next's duplicate check there keeps the build within shared-hosting memory.
  typescript: { ignoreBuildErrors: process.env.SKIP_NEXT_TYPECHECK === '1' },
  productionBrowserSourceMaps: false,
  experimental: {
    webpackMemoryOptimizations: true,
    serverSourceMaps: false,
    preloadEntriesOnStart: false,
  },
  turbopack: { root: __dirname },
};

module.exports = nextConfig;
