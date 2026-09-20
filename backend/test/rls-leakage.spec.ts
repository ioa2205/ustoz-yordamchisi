/**
 * Phase 2 — Cross-tenant leakage tests.
 *
 * Seeds two schools with students, runs identical reads under each school's
 * scope, and asserts each sees only its own rows. Includes a raw
 * `prisma.$queryRaw` case to prove the DATABASE blocks cross-tenant reads,
 * not the application code.
 *
 * This is the proof harness referenced in
 * project-documentation/multi-tenant-platform-plan.md §5, §9.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { Prisma } from '@prisma/client'
import { createTestApp } from './helpers/create-test-app.js'
import { resetDb, getTestPrisma } from './helpers/test-db.js'
import { PrismaService } from '../src/prisma/prisma.service.js'
import { RlsContextService } from '../src/prisma/rls-context.service.js'
import type { TenantScope } from '../src/prisma/rls-context.types.js'

describe('Phase 2 — RLS tenant isolation (leakage tests)', () => {
  let app: NestFastifyApplication
  let prisma: PrismaService
  let rls: RlsContextService

  // Fixed IDs for deterministic assertions.
  const PROVINCE_ID = 'test_province_rls'
  const DISTRICT_ID = 'test_district_rls'
  const SCHOOL_A_ID = 'test_school_a'
  const SCHOOL_B_ID = 'test_school_b'
  const TEACHER_A_ID = 'test_teacher_a'
  const TEACHER_B_ID = 'test_teacher_b'
  const STUDENT_A_ID = 'test_student_a'
  const STUDENT_B_ID = 'test_student_b'

  beforeAll(async () => {
    app = await createTestApp()
    prisma = getTestPrisma(app)
    rls = app.get(RlsContextService)
  })

  beforeEach(async () => {
    await resetDb(app)
    await seedTwoSchools()
  })

  afterAll(async () => {
    await app.close()
  })

  /**
   * Seeds:
   *  - One Province → one District
   *  - School A and School B in that District
   *  - A teacher + student in each school
   */
  async function seedTwoSchools(): Promise<void> {
    // Region hierarchy
    await prisma.region.create({
      data: { id: PROVINCE_ID, name: 'Test Province', kind: 'PROVINCE' },
    })
    await prisma.region.create({
      data: {
        id: DISTRICT_ID,
        name: 'Test District',
        kind: 'DISTRICT',
        parentId: PROVINCE_ID,
      },
    })

    // Two schools
    await prisma.school.create({
      data: {
        id: SCHOOL_A_ID,
        name: 'School A',
        code: 'SCHOOL-A',
        regionId: DISTRICT_ID,
      },
    })
    await prisma.school.create({
      data: {
        id: SCHOOL_B_ID,
        name: 'School B',
        code: 'SCHOOL-B',
        regionId: DISTRICT_ID,
      },
    })

    // Teachers (User rows — not RLS-protected, but needed for FK references)
    await prisma.user.create({
      data: {
        id: TEACHER_A_ID,
        email: 'teacher-a@rls-test.local',
        role: 'TEACHER',
        schoolId: SCHOOL_A_ID,
        profile: { create: { fullName: 'Teacher A' } },
        preferences: { create: {} },
      },
    })
    await prisma.user.create({
      data: {
        id: TEACHER_B_ID,
        email: 'teacher-b@rls-test.local',
        role: 'TEACHER',
        schoolId: SCHOOL_B_ID,
        profile: { create: { fullName: 'Teacher B' } },
        preferences: { create: {} },
      },
    })

    // Students (RLS-protected table)
    await prisma.student.create({
      data: {
        id: STUDENT_A_ID,
        fullName: 'Student A',
        createdById: TEACHER_A_ID,
        schoolId: SCHOOL_A_ID,
      },
    })
    await prisma.student.create({
      data: {
        id: STUDENT_B_ID,
        fullName: 'Student B',
        createdById: TEACHER_B_ID,
        schoolId: SCHOOL_B_ID,
      },
    })
  }

  // ─── Scope helpers ─────────────────────────────────────────────────────

  const schoolAScope: TenantScope = {
    scope: 'school',
    schoolId: SCHOOL_A_ID,
    regionId: null,
  }

  const schoolBScope: TenantScope = {
    scope: 'school',
    schoolId: SCHOOL_B_ID,
    regionId: null,
  }

  const regionScope: TenantScope = {
    scope: 'region',
    schoolId: null,
    regionId: DISTRICT_ID,
  }

  const ministryScope: TenantScope = {
    scope: 'ministry',
    schoolId: null,
    regionId: null,
  }

  const noScope: TenantScope = {
    scope: '' as 'school', // Intentionally invalid — simulates missing GUC
    schoolId: null,
    regionId: null,
  }

  // ─── Tests ─────────────────────────────────────────────────────────────

  describe('school scope — Prisma findMany', () => {
    it('School A scope sees only School A students', async () => {
      const students = await rls.withTenantScope(schoolAScope, (tx) =>
        tx.student.findMany(),
      )
      expect(students).toHaveLength(1)
      expect(students[0]?.id).toBe(STUDENT_A_ID)
      expect(students[0]?.fullName).toBe('Student A')
    })

    it('School B scope sees only School B students', async () => {
      const students = await rls.withTenantScope(schoolBScope, (tx) =>
        tx.student.findMany(),
      )
      expect(students).toHaveLength(1)
      expect(students[0]?.id).toBe(STUDENT_B_ID)
      expect(students[0]?.fullName).toBe('Student B')
    })
  })

  describe('school scope — raw SQL query (the proof)', () => {
    it('raw SELECT * FROM Student under School A scope returns only School A rows', async () => {
      const rows = await rls.withTenantScope(schoolAScope, (tx) =>
        tx.$queryRaw<{ id: string; fullName: string }[]>(
          Prisma.sql`SELECT "id", "fullName" FROM "Student"`,
        ),
      )
      expect(rows).toHaveLength(1)
      expect(rows[0]?.id).toBe(STUDENT_A_ID)
    })

    it('raw SELECT under School B scope returns only School B rows', async () => {
      const rows = await rls.withTenantScope(schoolBScope, (tx) =>
        tx.$queryRaw<{ id: string; fullName: string }[]>(
          Prisma.sql`SELECT "id", "fullName" FROM "Student"`,
        ),
      )
      expect(rows).toHaveLength(1)
      expect(rows[0]?.id).toBe(STUDENT_B_ID)
    })
  })

  describe('region scope — widens visibility to all schools in the region', () => {
    it('region admin sees students from both schools', async () => {
      const students = await rls.withTenantScope(regionScope, (tx) =>
        tx.student.findMany({ orderBy: { fullName: 'asc' } }),
      )
      expect(students).toHaveLength(2)
      expect(students.map((s) => s.id).sort()).toEqual(
        [STUDENT_A_ID, STUDENT_B_ID].sort(),
      )
    })

    it('region admin sees both schools via raw query', async () => {
      const rows = await rls.withTenantScope(regionScope, (tx) =>
        tx.$queryRaw<{ id: string }[]>(
          Prisma.sql`SELECT "id" FROM "Student" ORDER BY "fullName"`,
        ),
      )
      expect(rows).toHaveLength(2)
    })
  })

  describe('ministry scope — sees everything', () => {
    it('ministry admin sees all students', async () => {
      const students = await rls.withTenantScope(ministryScope, (tx) =>
        tx.student.findMany(),
      )
      expect(students).toHaveLength(2)
    })

    it('ministry admin sees all students via raw query', async () => {
      const rows = await rls.withTenantScope(ministryScope, (tx) =>
        tx.$queryRaw<{ id: string }[]>(
          Prisma.sql`SELECT "id" FROM "Student"`,
        ),
      )
      expect(rows).toHaveLength(2)
    })
  })

  describe('no scope (safe default) — sees nothing', () => {
    it('an unscoped query returns zero rows', async () => {
      const students = await rls.withTenantScope(noScope, (tx) =>
        tx.student.findMany(),
      )
      expect(students).toHaveLength(0)
    })

    it('an unscoped raw query returns zero rows', async () => {
      const rows = await rls.withTenantScope(noScope, (tx) =>
        tx.$queryRaw<{ id: string }[]>(
          Prisma.sql`SELECT "id" FROM "Student"`,
        ),
      )
      expect(rows).toHaveLength(0)
    })
  })

  describe('cross-school write attempt', () => {
    it('cannot insert a student into School B while scoped to School A', async () => {
      await expect(
        rls.withTenantScope(schoolAScope, (tx) =>
          tx.student.create({
            data: {
              fullName: 'Injected Student',
              createdById: TEACHER_A_ID,
              schoolId: SCHOOL_B_ID, // <-- attempting to write into School B
            },
          }),
        ),
      ).rejects.toThrow()
    })
  })

  describe('province-level region scope', () => {
    it('province admin sees schools under child districts', async () => {
      // The regionScope uses DISTRICT_ID; test with PROVINCE_ID
      const provinceScope: TenantScope = {
        scope: 'region',
        schoolId: null,
        regionId: PROVINCE_ID,
      }
      const students = await rls.withTenantScope(provinceScope, (tx) =>
        tx.student.findMany(),
      )
      // Both schools are under the district which is under this province
      expect(students).toHaveLength(2)
    })
  })

  describe('multiple RLS-protected tables', () => {
    it('Classroom table is also RLS-protected', async () => {
      // Seed a classroom in each school
      await prisma.classroom.create({
        data: {
          name: 'Math A',
          subject: 'Math',
          teacherId: TEACHER_A_ID,
          schoolId: SCHOOL_A_ID,
        },
      })
      await prisma.classroom.create({
        data: {
          name: 'Math B',
          subject: 'Math',
          teacherId: TEACHER_B_ID,
          schoolId: SCHOOL_B_ID,
        },
      })

      const classroomsA = await rls.withTenantScope(schoolAScope, (tx) =>
        tx.classroom.findMany(),
      )
      expect(classroomsA).toHaveLength(1)
      expect(classroomsA[0]?.name).toBe('Math A')

      const classroomsB = await rls.withTenantScope(schoolBScope, (tx) =>
        tx.classroom.findMany(),
      )
      expect(classroomsB).toHaveLength(1)
      expect(classroomsB[0]?.name).toBe('Math B')
    })
  })
})
