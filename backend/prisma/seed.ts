/**
 * Idempotent database seed.
 *
 * Run via `pnpm --filter backend run db:seed` (locally) or as part of the
 * CI pipeline against a fresh database. Every operation uses `upsert` so
 * re-running on a populated DB is a no-op.
 *
 * Seeds:
 *  - Tenancy roots (Demo Province -> Demo District -> Demo School)
 *  - SystemSetting rows (rate_limits)
 *  - Permission catalog (§14.2)
 *  - RolePermission mappings (per-role default bundles)
 *  - FeatureFlag rows from @app/types (FEATURE_FLAG_KEYS — empty in Phase 0)
 *  - Three demo communities
 *  - One dev superadmin (only if ADMIN_BOOTSTRAP_EMAIL is set)
 */

import { PrismaClient, RegionKind, Role } from '@prisma/client'
import argon2 from 'argon2'

const prisma = new PrismaClient()

// ─── Permission catalog ───────────────────────────────────────────────────
// Canonical list — source of truth lives here and is mirrored by @app/types
// (Phase 3 owns the TypeScript union). Adding a key requires a new migration
// + this seed update.

type PermissionSeed = {
  key: string
  description: string
  category: string
  roles: Role[]
}

const PERMISSIONS: PermissionSeed[] = [
  {
    key: 'users:read',
    description: 'Read user records (list, detail, search).',
    category: 'users',
    roles: [Role.SUPPORT, Role.OPS, Role.PRODUCT_VIEWER, Role.SECURITY, Role.ADMIN, Role.SUPERADMIN],
  },
  {
    key: 'users:suspend',
    description: 'Suspend or reactivate a user account.',
    category: 'users',
    roles: [Role.SUPPORT, Role.ADMIN, Role.SUPERADMIN],
  },
  {
    key: 'users:role_change',
    description: 'Change a user\'s role.',
    category: 'users',
    roles: [Role.ADMIN, Role.SUPERADMIN],
  },
  {
    key: 'users:delete',
    description: 'Hard-delete a user account (irreversible after GDPR grace).',
    category: 'users',
    roles: [Role.SUPERADMIN],
  },
  {
    key: 'users:impersonate',
    description: 'Impersonate a user for support purposes (1h cap, audited).',
    category: 'users',
    roles: [Role.SUPPORT, Role.SUPERADMIN],
  },
  {
    key: 'users:force_logout',
    description: 'Revoke all sessions for a user.',
    category: 'users',
    roles: [Role.SUPPORT, Role.ADMIN, Role.SUPERADMIN],
  },
  {
    key: 'users:reset_password',
    description: 'Issue a password-reset link or set a temporary password.',
    category: 'users',
    roles: [Role.SUPPORT, Role.ADMIN, Role.SUPERADMIN],
  },
  {
    key: 'users:export_data',
    description: 'Export a single user\'s data outside the GDPR flow.',
    category: 'users',
    roles: [Role.ADMIN, Role.SUPERADMIN],
  },
  {
    key: 'ai:view_costs',
    description: 'View AI usage and cost dashboards.',
    category: 'ai',
    roles: [Role.OPS, Role.PRODUCT_VIEWER, Role.ADMIN, Role.SUPERADMIN],
  },
  {
    key: 'ai:retry_jobs',
    description: 'Retry failed AI jobs from the queue.',
    category: 'ai',
    roles: [Role.OPS, Role.ADMIN, Role.SUPERADMIN],
  },
  {
    key: 'ai:override_budget',
    description: 'Override the daily AI budget cap.',
    category: 'ai',
    roles: [Role.ADMIN, Role.SUPERADMIN],
  },
  {
    key: 'settings:read',
    description: 'Read system settings.',
    category: 'settings',
    roles: [Role.SUPPORT, Role.OPS, Role.PRODUCT_VIEWER, Role.SECURITY, Role.ADMIN, Role.SUPERADMIN],
  },
  {
    key: 'settings:write',
    description: 'Modify system settings.',
    category: 'settings',
    roles: [Role.ADMIN, Role.SUPERADMIN],
  },
  {
    key: 'flags:read',
    description: 'Read feature flag state.',
    category: 'flags',
    roles: [Role.SUPPORT, Role.OPS, Role.PRODUCT_VIEWER, Role.SECURITY, Role.ADMIN, Role.SUPERADMIN],
  },
  {
    key: 'flags:write',
    description: 'Create, update, or remove feature flags.',
    category: 'flags',
    roles: [Role.ADMIN, Role.SUPERADMIN],
  },
  {
    key: 'flags:killswitch',
    description: 'Trigger emergency kill switches on feature flags.',
    category: 'flags',
    roles: [Role.OPS, Role.ADMIN, Role.SUPERADMIN],
  },
  {
    key: 'audit:read',
    description: 'Read the admin audit log.',
    category: 'audit',
    roles: [Role.SECURITY, Role.ADMIN, Role.SUPERADMIN],
  },
  {
    key: 'audit:export',
    description: 'Export the admin audit log.',
    category: 'audit',
    roles: [Role.SECURITY, Role.ADMIN, Role.SUPERADMIN],
  },
  {
    key: 'content:moderate',
    description: 'Moderate community content (hide, remove, restore).',
    category: 'content',
    roles: [Role.SUPPORT, Role.ADMIN, Role.SUPERADMIN],
  },
  {
    key: 'ops:queue_admin',
    description: 'Inspect, retry, or drain BullMQ queues.',
    category: 'ops',
    roles: [Role.OPS, Role.ADMIN, Role.SUPERADMIN],
  },
  {
    key: 'ops:cache_admin',
    description: 'Manage Redis cache (inspect, purge).',
    category: 'ops',
    roles: [Role.OPS, Role.ADMIN, Role.SUPERADMIN],
  },
  {
    key: 'ops:db_inspect',
    description: 'Inspect database health and basic counts.',
    category: 'ops',
    roles: [Role.OPS, Role.ADMIN, Role.SUPERADMIN],
  },
  {
    key: 'gdpr:export',
    description: 'Process GDPR Article 15 / 20 data export requests.',
    category: 'gdpr',
    roles: [Role.SUPPORT, Role.SECURITY, Role.ADMIN, Role.SUPERADMIN],
  },
  {
    key: 'gdpr:delete',
    description: 'Process GDPR Article 17 deletion requests.',
    category: 'gdpr',
    roles: [Role.SECURITY, Role.ADMIN, Role.SUPERADMIN],
  },
  {
    key: 'support:notes_write',
    description: 'Write internal CRM notes on a user.',
    category: 'support',
    roles: [Role.SUPPORT, Role.ADMIN, Role.SUPERADMIN],
  },
  {
    key: 'grants:create',
    description: 'Create time-limited permission grants (break-glass).',
    category: 'admin',
    roles: [Role.SUPERADMIN],
  },
]

// ─── System settings ──────────────────────────────────────────────────────
// Architecture §12 — rate-limit defaults. Stored as JSON so ops can tune at
// runtime via SystemSetting writes (settings:write permission).

const SYSTEM_SETTINGS: { key: string; value: unknown }[] = [
  {
    key: 'rate_limits',
    value: {
      default: { perMinute: 60, scope: 'ip' },
      auth: { perMinute: 10, scope: 'ip' },
      ai: { perMinute: 30, scope: 'user' },
    },
  },
  {
    key: 'ai_budget',
    value: {
      dailyUsdCap: 200,
      perUserDailyUsdCap: 5,
      alertThresholdPercent: 80,
    },
  },
]

// ─── Feature flags ────────────────────────────────────────────────────────
// Phase 0 ships an empty FEATURE_FLAG_KEYS union from @app/types; Phase 7+
// adds real keys. We read whatever exists at run-time and seed it disabled.

async function loadFeatureFlagKeys(): Promise<readonly string[]> {
  try {
    // Optional import — package may not export the union yet.
    const mod = (await import('@app/types').catch(() => null)) as
      | { FEATURE_FLAG_KEYS?: readonly string[] }
      | null
    return mod?.FEATURE_FLAG_KEYS ?? []
  } catch {
    return []
  }
}

// ─── Demo communities ─────────────────────────────────────────────────────

const DEMO_COMMUNITIES = [
  { slug: 'general', name: 'General', description: 'All teachers welcome.' },
  { slug: 'math-teachers', name: 'Math Teachers', description: 'Mathematics curriculum and pedagogy.' },
  { slug: 'language-arts', name: 'Language Arts', description: 'Reading, writing, literature.' },
]

// ─── Tenancy roots ──────────────────────────────────────────────
// Every tenant row hangs off a School, and a School hangs off a DISTRICT
// Region. The Phase 1 migration inserts this pair once, but a migration only
// ever runs once — the vitest suite's `TRUNCATE … CASCADE` (see
// test/helpers/test-db.ts) removes them and nothing puts them back, which
// leaves later seeds failing on `User_schoolId_fkey`. They are reference data,
// so the seed owns them. Ids match the migration exactly.

const DEMO_REGION_PROVINCE_ID = 'demo_region_province'
const DEMO_REGION_DISTRICT_ID = 'demo_region_district'
export const DEMO_SCHOOL_ID = 'demo_school_default'

// ─── Run ──────────────────────────────────────────────────────────────────

async function main() {
  console.log('Seeding database…')

  let permissionCount = 0
  let rolePermissionCount = 0
  let settingCount = 0
  let flagCount = 0
  let communityCount = 0
  let superadminAction: 'created' | 'updated' | 'skipped' = 'skipped'

  await prisma.$transaction(async (tx) => {
    // Permissions + role mappings.
    for (const p of PERMISSIONS) {
      await tx.permission.upsert({
        where: { key: p.key },
        update: { description: p.description, category: p.category },
        create: { key: p.key, description: p.description, category: p.category },
      })
      permissionCount++

      for (const role of p.roles) {
        await tx.rolePermission.upsert({
          where: { role_permissionKey: { role, permissionKey: p.key } },
          update: {},
          create: { role, permissionKey: p.key },
        })
        rolePermissionCount++
      }
    }

    // System settings.
    for (const s of SYSTEM_SETTINGS) {
      await tx.systemSetting.upsert({
        where: { key: s.key },
        update: { value: s.value as never },
        create: { key: s.key, value: s.value as never },
      })
      settingCount++
    }

    // Tenancy roots — must exist before anything carrying a schoolId.
    await tx.region.upsert({
      where: { id: DEMO_REGION_PROVINCE_ID },
      update: {},
      create: { id: DEMO_REGION_PROVINCE_ID, name: 'Demo Province', kind: RegionKind.PROVINCE },
    })
    await tx.region.upsert({
      where: { id: DEMO_REGION_DISTRICT_ID },
      update: {},
      create: {
        id: DEMO_REGION_DISTRICT_ID,
        name: 'Demo District',
        kind: RegionKind.DISTRICT,
        parentId: DEMO_REGION_PROVINCE_ID,
      },
    })
    await tx.school.upsert({
      where: { id: DEMO_SCHOOL_ID },
      update: {},
      create: {
        id: DEMO_SCHOOL_ID,
        name: 'Demo School',
        code: 'DEMO-SCHOOL',
        regionId: DEMO_REGION_DISTRICT_ID,
        isActive: true,
      },
    })

    // Demo communities.
    for (const c of DEMO_COMMUNITIES) {
      await tx.community.upsert({
        where: { slug: c.slug },
        update: { name: c.name, description: c.description },
        create: { slug: c.slug, name: c.name, description: c.description },
      })
      communityCount++
    }
  })

  // Feature flags — outside the transaction; depends on lazy @app/types import.
  const flagKeys = await loadFeatureFlagKeys()
  for (const key of flagKeys) {
    await prisma.featureFlag.upsert({
      where: { key },
      update: {},
      create: {
        key,
        enabled: false,
        rolloutPercent: 0,
        killSwitch: false,
        description: `Auto-seeded placeholder for flag "${key}". Edit via admin UI.`,
      },
    })
    flagCount++
  }

  // Dev superadmin bootstrap.
  const adminEmail = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim()
  if (!adminEmail) {
    console.warn('ADMIN_BOOTSTRAP_EMAIL not set — skipping superadmin bootstrap.')
  } else {
    const passwordHash = await argon2.hash('dev-password-change-me', {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    })
    const existing = await prisma.user.findUnique({ where: { email: adminEmail } })
    const user = await prisma.user.upsert({
      where: { email: adminEmail },
      update: { role: Role.SUPERADMIN },
      create: {
        email: adminEmail,
        passwordHash,
        role: Role.SUPERADMIN,
        status: 'ACTIVE',
        authProvider: 'EMAIL',
        emailVerifiedAt: new Date(),
      },
    })
    await prisma.profile.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id, fullName: 'Dev Superadmin' },
    })
    superadminAction = existing ? 'updated' : 'created'
  }

  console.log(
    `Seeded: ${settingCount} settings, ${permissionCount} permissions, ` +
      `${rolePermissionCount} role-permission edges, ${flagCount} feature flags, ` +
      `${communityCount} communities, superadmin ${superadminAction}.`,
  )
}

main()
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
