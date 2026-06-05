import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': resolve(here, 'src'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./test/setup.ts'],
    include: ['test/**/*.spec.ts', 'test/**/*.spec.tsx'],
    // v8 coverage instrumentation roughly triples render-heavy tests; the
    // default 5 s timeout flakes under `--coverage`. Backend uses 30 s; give
    // the jsdom suite comparable head-room so coverage runs stay deterministic.
    testTimeout: 15_000,
    hookTimeout: 15_000,
    // Keep jsdom transforms from starving render-heavy specs on larger hosts.
    maxWorkers: 4,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'json', 'html'],
      reportsDirectory: './coverage',
      // Scope the gate to the unit-testable LOGIC surface: lib utilities, the
      // zustand stores, and the per-feature data hooks. Deliberately excluded:
      //  - `app/**` (Next.js App Router server/route files) and large feature
      //    VIEW components (editors, wizards, boards, page-clients, marketing)
      //    — these are integration/visual and are exercised by the Playwright
      //    E2E suite, per this phase's "MSW for unit, real backend for E2E"
      //    split. Unit-testing 400-line editors produces exactly the brittle
      //    snapshot-ish tests the phase forbids.
      // The 7 named design-system component tests still run and pass; they just
      // don't move this number (their source lives in packages/ui).
      include: [
        'src/lib/**/*.{ts,tsx}',
        'src/stores/**/*.{ts,tsx}',
        'src/features/**/hooks/**/*.{ts,tsx}',
      ],
      exclude: [
        'src/**/*.d.ts',
        'src/**/types.ts',
        'src/**/*.types.ts',
        'src/**/*.stories.{ts,tsx}',
      ],
      // Phase 19 hard-fail gate (frontend: ≥65 % lines). Run
      // `pnpm --filter frontend test:coverage`.
      thresholds: {
        lines: 65,
        statements: 65,
        functions: 55,
        branches: 55,
      },
    },
  },
})
