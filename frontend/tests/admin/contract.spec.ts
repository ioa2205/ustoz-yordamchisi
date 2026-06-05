import { test, expect, type APIRequestContext } from '@playwright/test'
import { z } from 'zod'
import { accounts } from './helpers'

/**
 * Admin API contract / drift guard.
 *
 * The admin client is typed by hand in `src/features/admin/api/types.ts` because
 * the OpenAPI codegen pipeline (`pnpm codegen:api`) only emits a `/admin/users`
 * placeholder today (it needs a live NestJS boot to regenerate). Hand-authored
 * types can silently drift from the real backend responses.
 *
 * This test calls the real admin endpoints with a SUPERADMIN token and validates
 * a sample of responses against zod schemas that mirror those hand-authored
 * shapes. If the backend changes a field, this fails in CI — the early-warning
 * the compiler can't give us until codegen catches up (then delete this file).
 *
 * Requires the full stack + seeded admin user (same prerequisites as the other
 * admin specs). API base defaults to the dev backend; override with
 * `E2E_API_BASE_URL`.
 */
const API_BASE =
  process.env.E2E_API_BASE_URL ??
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  'http://localhost:3001/api/v1'

// ── zod mirrors of src/features/admin/api/types.ts ───────────────────────────
const roleSchema = z.enum([
  'TEACHER',
  'STUDENT',
  'SUPPORT',
  'OPS',
  'PRODUCT_VIEWER',
  'SECURITY',
  'ADMIN',
  'SUPERADMIN',
])

const userStatusSchema = z.enum([
  'ACTIVE',
  'SUSPENDED',
  'PENDING_VERIFICATION',
  'DEACTIVATED',
])

const whoamiSchema = z.object({
  userId: z.string(),
  role: roleSchema,
  permissions: z.array(z.string()),
  impersonating: z
    .object({
      targetUserId: z.string(),
      impersonationSessionId: z.string().nullable(),
    })
    .nullable(),
})

const userListItemSchema = z.object({
  id: z.string(),
  email: z.string(),
  fullName: z.string(),
  role: roleSchema,
  status: userStatusSchema,
  createdAt: z.string(),
  lastLoginAt: z.string().nullable(),
  deletedAt: z.string().nullable(),
})

const userListResultSchema = z.object({
  data: z.array(userListItemSchema),
  pageInfo: z.object({ nextCursor: z.string().nullable() }),
})

const dashboardOverviewSchema = z.object({
  users: z.object({ total: z.number(), last24h: z.number(), last7d: z.number() }),
  activeUsers: z.object({ dau: z.number(), wau: z.number(), mau: z.number() }),
  activeClassrooms: z.number(),
  aiSpendMtdUsd: z.number(),
  topFeatures: z.array(z.object({ feature: z.string(), count: z.number() })),
  errorRate: z.number(),
  p95Ms: z.number(),
  metricsAsOf: z.string().nullable(),
})

const permissionCategorySchema = z.object({
  category: z.string(),
  permissions: z.array(z.object({ key: z.string(), description: z.string() })),
})

const featureFlagSchema = z.object({
  key: z.string(),
  enabled: z.boolean(),
  rolloutPercent: z.number(),
  rolloutCohort: z.string().nullable(),
  killSwitch: z.boolean(),
  description: z.string(),
  updatedById: z.string().nullable(),
  updatedAt: z.string(),
  createdAt: z.string(),
})

async function authHeader(request: APIRequestContext): Promise<Record<string, string>> {
  const res = await request.post(`${API_BASE}/auth/login`, {
    data: { email: accounts.superadmin.email, password: accounts.superadmin.password },
  })
  expect(res.ok(), `login failed: ${res.status()}`).toBeTruthy()
  const body = (await res.json()) as { accessToken?: string }
  expect(body.accessToken, 'login response missing accessToken').toBeTruthy()
  return { authorization: `Bearer ${body.accessToken}` }
}

/** Parse with a readable failure that names the offending fields. */
function expectShape<T>(schema: z.ZodType<T>, body: unknown, label: string): void {
  const result = schema.safeParse(body)
  expect(result.success, `${label} drifted:\n${result.success ? '' : JSON.stringify(result.error.issues, null, 2)}`).toBe(true)
}

test.describe('admin API contract (hand-authored types vs live backend)', () => {
  test('GET /admin/whoami matches AdminWhoami', async ({ request }) => {
    const headers = await authHeader(request)
    const res = await request.get(`${API_BASE}/admin/whoami`, { headers })
    expect(res.ok(), `whoami: ${res.status()}`).toBeTruthy()
    expectShape(whoamiSchema, await res.json(), 'AdminWhoami')
  })

  test('GET /admin/users matches AdminUserListResult (CursorPage)', async ({ request }) => {
    const headers = await authHeader(request)
    const res = await request.get(`${API_BASE}/admin/users?limit=5`, { headers })
    expect(res.ok(), `users: ${res.status()}`).toBeTruthy()
    expectShape(userListResultSchema, await res.json(), 'AdminUserListResult')
  })

  test('GET /admin/dashboard/overview matches DashboardOverview', async ({ request }) => {
    const headers = await authHeader(request)
    const res = await request.get(`${API_BASE}/admin/dashboard/overview`, { headers })
    expect(res.ok(), `overview: ${res.status()}`).toBeTruthy()
    expectShape(dashboardOverviewSchema, await res.json(), 'DashboardOverview')
  })

  test('GET /admin/permissions matches PermissionCategory[]', async ({ request }) => {
    const headers = await authHeader(request)
    const res = await request.get(`${API_BASE}/admin/permissions`, { headers })
    expect(res.ok(), `permissions: ${res.status()}`).toBeTruthy()
    expectShape(z.array(permissionCategorySchema), await res.json(), 'PermissionCategory[]')
  })

  test('GET /admin/flags matches AdminFeatureFlag[]', async ({ request }) => {
    const headers = await authHeader(request)
    const res = await request.get(`${API_BASE}/admin/flags`, { headers })
    expect(res.ok(), `flags: ${res.status()}`).toBeTruthy()
    expectShape(z.array(featureFlagSchema), await res.json(), 'AdminFeatureFlag[]')
  })
})
