import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'
import { withSentryConfig } from '@sentry/nextjs'

const withNextIntl = createNextIntlPlugin('./src/i18n.ts')

const config: NextConfig = {
  // Standalone output keeps the Phase 22 Dockerfile small — Next bundles its
  // server runtime alongside the application, so the image doesn't need to
  // ship node_modules. We gate this on an env var because the trace-copy step
  // requires symlink permissions Windows doesn't grant by default; CI/Docker
  // (Linux) sets `NEXT_OUTPUT_STANDALONE=1`.
  ...(process.env.NEXT_OUTPUT_STANDALONE === '1' ? ({ output: 'standalone' } as const) : {}),
  reactStrictMode: true,
  // Keep Railway's constrained build container from retaining all compiler
  // graphs in the main process. These settings affect builds, not app behavior.
  experimental: {
    webpackBuildWorker: true,
    webpackMemoryOptimizations: true,
    cpus: 2,
    optimizePackageImports: [
      'lucide-react',
      '@app/ui',
      '@radix-ui/react-dialog',
      '@radix-ui/react-dropdown-menu',
      '@radix-ui/react-popover',
      '@radix-ui/react-tooltip',
      '@radix-ui/react-switch',
    ],
  },
  // Workspace packages live outside `frontend/node_modules` and ship raw TS.
  // Without transpilePackages, the Next compiler refuses to parse them.
  transpilePackages: ['@app/ui', '@app/types', '@app/zod-schemas', '@app/observability'],
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'ustoz-yordamchisi.uz' }],
        destination: 'https://www.ustoz-yordamchisi.uz/:path*',
        permanent: true,
      },
    ]
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ]
  },
}

export default withSentryConfig(withNextIntl(config), {
  ...(process.env.SENTRY_ORG ? { org: process.env.SENTRY_ORG } : {}),
  ...(process.env.SENTRY_PROJECT ? { project: process.env.SENTRY_PROJECT } : {}),
  ...(process.env.SENTRY_AUTH_TOKEN ? { authToken: process.env.SENTRY_AUTH_TOKEN } : {}),
  silent: !process.env.CI,
  ...(process.env.SENTRY_RELEASE ? { release: { name: process.env.SENTRY_RELEASE } } : {}),
  sourcemaps: {
    deleteSourcemapsAfterUpload: true,
  },
  webpack: {
    treeshake: {
      removeDebugLogging: true,
    },
  },
})
