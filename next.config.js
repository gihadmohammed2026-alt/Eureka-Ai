/** @type {import('next').NextConfig} */
const nextConfig = {
  images: { unoptimized: true },
  // CI runs `npm run typecheck` separately. The build wrapper enables this
  // flag to avoid repeating that memory-heavy pass on shared hosting.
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
