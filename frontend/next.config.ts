import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'

const withNextIntl = createNextIntlPlugin('./src/i18n.ts')

const config: NextConfig = {
  // Standalone output keeps the Phase 22 Dockerfile small — Next bundles its
  // server runtime alongside the application, so the image doesn't need to
  // ship node_modules. We gate this on an env var because the trace-copy step
  // requires symlink permissions Windows doesn't grant by default; CI/Docker
  // (Linux) sets `NEXT_OUTPUT_STANDALONE=1`.
  ...(process.env.NEXT_OUTPUT_STANDALONE === '1'
    ? ({ output: 'standalone' } as const)
    : {}),
  reactStrictMode: true,
  // Workspace packages live outside `frontend/node_modules` and ship raw TS.
  // Without transpilePackages, the Next compiler refuses to parse them.
  transpilePackages: [
    '@app/ui',
    '@app/types',
    '@app/zod-schemas',
    '@app/observability',
  ],
}

export default withNextIntl(config)
