import { defineConfig, devices } from '@playwright/test'

/**
 * Golden-path E2E suite (Phase 19).
 *
 * Prerequisites (see e2e/README.md):
 *   1. Backing stack:  docker compose -f infrastructure/docker-compose.test.yml up -d
 *   2. Migrate + seed: pnpm --filter backend db:migrate:deploy && pnpm --filter backend db:seed:e2e
 *      (with DATABASE_URL pointed at :55432 / ustoz_test)
 *   3. Backend on :3001 and frontend on :3000, both pointed at the test stack
 *      (DATABASE_URL :55432, REDIS_URL :56379, AI_SERVICE_URL http://localhost:18000).
 *
 * Runs serially against the single-instance dev stack, matching the admin suite.
 */
export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
