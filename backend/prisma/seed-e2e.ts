/**
 * E2E / admin-UI test seed. Idempotent.
 *
 * Creates the deterministic accounts the Playwright admin specs expect
 * (see `frontend/tests/admin/helpers.ts`) plus a large fixture of teacher
 * users so the virtualized list test has 1000+ rows to scroll.
 *
 * Run (from repo root, infra up):
 *   DATABASE_URL=... DIRECT_URL=... pnpm --filter backend exec tsx prisma/seed-e2e.ts
 *
 * Password for every account: `Password123!`.
 */
import { PrismaClient, Role } from '@prisma/client'
import argon2 from 'argon2'
import {
  DEFAULT_SCHOOL_ID,
  ensureDefaultSchool,
} from '../src/modules/auth/repositories/default-school.js'

const prisma = new PrismaClient()

const PASSWORD = 'Password123!'
const BULK_COUNT = 1200
const BULK_PREFIX = 'e2e-user-'

const NAMED: Array<{ email: string; role: Role; fullName: string }> = [
  { email: 'superadmin@ustoz.test', role: Role.SUPERADMIN, fullName: 'E2E Superadmin' },
  { email: 'support@ustoz.test', role: Role.SUPPORT, fullName: 'E2E Support' },
  { email: 'teacher@ustoz.test', role: Role.TEACHER, fullName: 'E2E Teacher' },
]

async function main() {
  console.log('Seeding E2E fixtures…')

  // argon2 is intentionally expensive; hash once and reuse for every fixture
  // account (they all share the same password).
  const passwordHash = await argon2.hash(PASSWORD, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  })

  // School-scoped accounts need a school, or every create they make fails
  // (B12). Platform roles (SUPERADMIN, SUPPORT) stay school-less.
  await ensureDefaultSchool(prisma)
  const schoolFor = (role: Role) =>
    role === Role.TEACHER || role === Role.STUDENT ? DEFAULT_SCHOOL_ID : null

  // ── Named accounts the specs log in as ───────────────────────────────────
  for (const acc of NAMED) {
    const user = await prisma.user.upsert({
      where: { email: acc.email },
      update: { role: acc.role, status: 'ACTIVE', passwordHash, schoolId: schoolFor(acc.role) },
      create: {
        email: acc.email,
        passwordHash,
        role: acc.role,
        schoolId: schoolFor(acc.role),
        status: 'ACTIVE',
        authProvider: 'EMAIL',
        emailVerifiedAt: new Date(),
      },
    })
    await prisma.profile.upsert({
      where: { userId: user.id },
      update: { fullName: acc.fullName },
      create: { userId: user.id, fullName: acc.fullName },
    })
  }

  // ── Bulk teacher fixture for virtualization / search / bulk-suspend ───────
  const existing = await prisma.user.count({ where: { email: { startsWith: BULK_PREFIX } } })
  // Fixtures seeded before B12 have no school; give them the default one.
  await prisma.user.updateMany({
    where: { email: { startsWith: BULK_PREFIX }, schoolId: null },
    data: { schoolId: DEFAULT_SCHOOL_ID },
  })
  if (existing >= BULK_COUNT) {
    console.log(`Bulk fixture already present (${existing} users) — skipping create.`)
  } else {
    const toCreate = Array.from({ length: BULK_COUNT }, (_, i) => {
      const n = String(i + 1).padStart(4, '0')
      return {
        email: `${BULK_PREFIX}${n}@ustoz.test`,
        passwordHash,
        role: i % 7 === 0 ? Role.STUDENT : Role.TEACHER,
        schoolId: DEFAULT_SCHOOL_ID,
        status: 'ACTIVE' as const,
        authProvider: 'EMAIL' as const,
        emailVerifiedAt: new Date(),
      }
    })
    // createMany skips the password hashing cost per row and is one round-trip.
    await prisma.user.createMany({ data: toCreate, skipDuplicates: true })

    // Back-fill profiles (createMany can't author relations) so names render
    // and the pg_trgm name search has data.
    const created = await prisma.user.findMany({
      where: { email: { startsWith: BULK_PREFIX }, profile: { is: null } },
      select: { id: true, email: true },
    })
    const profiles = created.map((u) => {
      const n = u.email.slice(BULK_PREFIX.length, BULK_PREFIX.length + 4)
      return { userId: u.id, fullName: `Test Teacher ${n}` }
    })
    // Chunk to keep the insert statement size sane.
    for (let i = 0; i < profiles.length; i += 500) {
      await prisma.profile.createMany({ data: profiles.slice(i, i + 500), skipDuplicates: true })
    }
  }

  // ── Feature flags ─────────────────────────────────────────────────────
  // FEATURE_FLAG_KEYS is empty in this phase, so the flags page would be empty
  // and the kill-switch UI never renders. Seed a few realistic flags so the
  // admin flags page (and its E2E coverage) has something to operate on.
  const FLAGS: Array<{ key: string; enabled: boolean; rolloutPercent: number; description: string }> = [
    { key: 'demo.new_dashboard', enabled: true, rolloutPercent: 50, description: 'Roll out the redesigned teacher dashboard.' },
    { key: 'demo.ai_lesson_planner', enabled: true, rolloutPercent: 100, description: 'Enable the AI lesson-planner beta.' },
    { key: 'demo.class_scribe', enabled: false, rolloutPercent: 0, description: 'Class Scribe live transcription.' },
  ]
  for (const f of FLAGS) {
    await prisma.featureFlag.upsert({
      where: { key: f.key },
      update: { description: f.description },
      create: {
        key: f.key,
        enabled: f.enabled,
        rolloutPercent: f.rolloutPercent,
        killSwitch: false,
        description: f.description,
      },
    })
  }

  // ── Admin audit log ──────────────────────────────────────────────────────
  // The audit page needs real entries to exercise expand/diff/export. Seed a
  // batch of varied, idempotent entries attributed to the superadmin acting on
  // bulk fixture users.
  const superadmin = await prisma.user.findUnique({ where: { email: 'superadmin@ustoz.test' } })
  const auditTargets = await prisma.user.findMany({
    where: { email: { startsWith: BULK_PREFIX } },
    select: { id: true, email: true },
    take: 60,
  })
  if (superadmin && auditTargets.length > 0) {
    const existingAudit = await prisma.adminAuditLog.count({
      where: { requestId: { startsWith: 'e2e-seed-' } },
    })
    if (existingAudit > 0) {
      console.log(`Audit fixture already present (${existingAudit} entries) — skipping.`)
    } else {
      const ACTIONS: Array<{ action: string; before: unknown; after: unknown; reason: string }> = [
        { action: 'user.suspend', before: { status: 'ACTIVE' }, after: { status: 'SUSPENDED' }, reason: 'Policy violation review.' },
        { action: 'user.unsuspend', before: { status: 'SUSPENDED' }, after: { status: 'ACTIVE' }, reason: 'Appeal approved.' },
        { action: 'user.role_change', before: { role: 'TEACHER' }, after: { role: 'SUPPORT' }, reason: 'Promoted to support staff.' },
        { action: 'user.force_logout', before: null, after: { sessionsRevoked: 3 }, reason: 'Suspicious activity.' },
        { action: 'user.reset_password', before: null, after: { resetLinkIssued: true }, reason: 'User support request.' },
      ]
      const entries = auditTargets.map((u, i) => {
        const a = ACTIONS[i % ACTIONS.length]!
        return {
          adminId: superadmin.id,
          action: a.action,
          targetType: 'user',
          targetId: u.id,
          before: a.before as never,
          after: a.after as never,
          reason: a.reason,
          impersonating: i % 11 === 0 ? u.id : null,
          ipAddress: '127.0.0.1',
          userAgent: 'e2e-seed',
          requestId: `e2e-seed-${String(i).padStart(4, '0')}`,
        }
      })
      await prisma.adminAuditLog.createMany({ data: entries })
      console.log(`Seeded ${entries.length} admin audit entries.`)
    }
  }

  const total = await prisma.user.count()
  console.log(
    `E2E seed done: ${NAMED.length} named accounts (Password123!), ` +
      `bulk fixture "${BULK_PREFIX}*", ${total} users total.`,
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
