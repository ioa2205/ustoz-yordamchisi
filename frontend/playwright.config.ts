import { defineConfig, devices } from '@playwright/test'

/**
 * Playwright config for admin E2E. Requires the full stack running
 * (backend + frontend) and seeded admin/teacher users. Prerequisites:
 *   - `pnpm --filter frontend dev` (or a built server) on PORT 3000
 *   - backend on :3001 with the Phase 11b admin API + seeded roles
 *   - `pnpm dlx playwright install` for browsers
 *
 * Run: `pnpm --filter frontend test:e2e -- admin/`
 */
export default defineConfig({
  testDir: './tests',
  // The admin specs drive a single-instance backend (one Node process) and a
  // single `next start` server. Running fully parallel saturates them (NextAuth
  // session refetches + SSR + admin queries × N workers), which surfaces as slow
  // whoami responses and spurious gate redirects. Serialize for deterministic
  // runs against a local/CI dev stack; bump workers only with a scaled backend.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
