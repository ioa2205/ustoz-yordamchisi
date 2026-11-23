import { RegionKind, type PrismaClient } from '@prisma/client'

/** Just the delegates needed, so the app's PrismaService and a seed's PrismaClient both fit. */
type SchoolDb = Pick<PrismaClient, 'region' | 'school'>

/**
 * The school every self-registered account joins until it is invited into a
 * real one (B12).
 *
 * Teachers are school-scoped (`resolveTenantScope`), and every tenant write is
 * stamped with the request's `schoolId` (`tenant-stamp.ts`). An account with no
 * school can therefore read nothing and create nothing. The Phase 1 migration
 * parked every pre-tenancy account in this "Demo School", and new sign-ups go
 * to the same place. Ids match the migration and `prisma/seed.ts` exactly.
 */
export const DEFAULT_SCHOOL_ID = 'demo_school_default'
const PROVINCE_ID = 'demo_region_province'
const DISTRICT_ID = 'demo_region_district'

let ensured: Promise<void> | null = null

/**
 * Makes sure the default school (and its region pair) exists. The migration
 * inserts these rows once, but nothing else guarantees they survive (a test
 * database's `TRUNCATE … CASCADE`, a hand-cleaned dev database). This runs once
 * per process; a failure is not cached, so the next sign-up retries.
 */
export function ensureDefaultSchool(prisma: SchoolDb): Promise<void> {
  ensured ??= upsertDefaultSchool(prisma).catch((err: unknown) => {
    ensured = null
    throw err
  })
  return ensured
}

/** Test-only: forget that the rows were ensured (after a database reset). */
export function resetDefaultSchoolCache(): void {
  ensured = null
}

async function upsertDefaultSchool(prisma: SchoolDb): Promise<void> {
  await prisma.region.upsert({
    where: { id: PROVINCE_ID },
    update: {},
    create: { id: PROVINCE_ID, name: 'Demo Province', kind: RegionKind.PROVINCE },
  })
  await prisma.region.upsert({
    where: { id: DISTRICT_ID },
    update: {},
    create: { id: DISTRICT_ID, name: 'Demo District', kind: RegionKind.DISTRICT, parentId: PROVINCE_ID },
  })
  await prisma.school.upsert({
    where: { id: DEFAULT_SCHOOL_ID },
    update: {},
    create: { id: DEFAULT_SCHOOL_ID, name: 'Demo School', code: 'DEMO-SCHOOL', regionId: DISTRICT_ID, isActive: true },
  })
}
