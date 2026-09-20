/**
 * Phase 2 — SET LOCAL transaction isolation proof.
 *
 * Verifies that two concurrent transactions with different school IDs do not
 * interfere. This is the "risky assumption" test from the Phase 2 prompt:
 * SET LOCAL must apply to the same connection the query runs on, and must NOT
 * leak across connections in the pool.
 *
 * The test opens two parallel `$transaction` blocks — one scoped to School A,
 * one scoped to School B — and confirms each sees only its own rows.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from './helpers/create-test-app.js'
import { resetDb, getTestPrisma } from './helpers/test-db.js'
import { PrismaService } from '../src/prisma/prisma.service.js'
import { RlsContextService } from '../src/prisma/rls-context.service.js'
import type { TenantScope } from '../src/prisma/rls-context.types.js'

describe('Phase 2 — SET LOCAL isolation across concurrent transactions', () => {
  let app: NestFastifyApplication
  let prisma: PrismaService
  let rls: RlsContextService

  const PROVINCE_ID = 'iso_province'
  const DISTRICT_ID = 'iso_district'
  const SCHOOL_A_ID = 'iso_school_a'
  const SCHOOL_B_ID = 'iso_school_b'
  const TEACHER_A_ID = 'iso_teacher_a'
  const TEACHER_B_ID = 'iso_teacher_b'

  beforeAll(async () => {
    app = await createTestApp()
    prisma = getTestPrisma(app)
    rls = app.get(RlsContextService)
  })

  beforeEach(async () => {
    await resetDb(app)

    // Seed region + schools + teachers + students
    await prisma.region.create({
      data: { id: PROVINCE_ID, name: 'Isolation Province', kind: 'PROVINCE' },
    })
    await prisma.region.create({
      data: {
        id: DISTRICT_ID,
        name: 'Isolation District',
        kind: 'DISTRICT',
        parentId: PROVINCE_ID,
      },
    })
    await prisma.school.create({
      data: { id: SCHOOL_A_ID, name: 'Isolation School A', code: 'ISO-A', regionId: DISTRICT_ID },
    })
    await prisma.school.create({
      data: { id: SCHOOL_B_ID, name: 'Isolation School B', code: 'ISO-B', regionId: DISTRICT_ID },
    })
    await prisma.user.create({
      data: {
        id: TEACHER_A_ID,
        email: 'iso-teacher-a@test.local',
        role: 'TEACHER',
        schoolId: SCHOOL_A_ID,
        profile: { create: { fullName: 'Iso Teacher A' } },
        preferences: { create: {} },
      },
    })
    await prisma.user.create({
      data: {
        id: TEACHER_B_ID,
        email: 'iso-teacher-b@test.local',
        role: 'TEACHER',
        schoolId: SCHOOL_B_ID,
        profile: { create: { fullName: 'Iso Teacher B' } },
        preferences: { create: {} },
      },
    })

    // 5 students per school for a more robust test
    for (let i = 1; i <= 5; i++) {
      await prisma.student.create({
        data: {
          fullName: `Student A-${i}`,
          createdById: TEACHER_A_ID,
          schoolId: SCHOOL_A_ID,
        },
      })
      await prisma.student.create({
        data: {
          fullName: `Student B-${i}`,
          createdById: TEACHER_B_ID,
          schoolId: SCHOOL_B_ID,
        },
      })
    }
  })

  afterAll(async () => {
    await app.close()
  })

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

  it('concurrent transactions see only their own rows', async () => {
    // Fire both transactions in parallel — they will be assigned different
    // connections from Prisma's pool. Each sets SET LOCAL with its own schoolId.
    const [studentsA, studentsB] = await Promise.all([
      rls.withTenantScope(schoolAScope, (tx) => tx.student.findMany()),
      rls.withTenantScope(schoolBScope, (tx) => tx.student.findMany()),
    ])

    expect(studentsA).toHaveLength(5)
    expect(studentsA.every((s) => s.fullName.startsWith('Student A-'))).toBe(true)

    expect(studentsB).toHaveLength(5)
    expect(studentsB.every((s) => s.fullName.startsWith('Student B-'))).toBe(true)
  })

  it('after a scoped transaction commits, the next un-scoped query sees zero rows', async () => {
    // First: scoped query
    const scoped = await rls.withTenantScope(schoolAScope, (tx) =>
      tx.student.findMany(),
    )
    expect(scoped).toHaveLength(5)

    // Second: a fresh transaction with no valid scope should see nothing
    const noScope: TenantScope = {
      scope: '' as 'school',
      schoolId: null,
      regionId: null,
    }
    const unscoped = await rls.withTenantScope(noScope, (tx) =>
      tx.student.findMany(),
    )
    expect(unscoped).toHaveLength(0)
  })

  it('SET LOCAL does not leak between sequential transactions on the same client', async () => {
    // Transaction 1: School A
    const studentsA = await rls.withTenantScope(schoolAScope, (tx) =>
      tx.student.findMany(),
    )
    expect(studentsA).toHaveLength(5)
    expect(studentsA.every((s) => s.schoolId === SCHOOL_A_ID)).toBe(true)

    // Transaction 2: School B — must NOT see School A's rows
    const studentsB = await rls.withTenantScope(schoolBScope, (tx) =>
      tx.student.findMany(),
    )
    expect(studentsB).toHaveLength(5)
    expect(studentsB.every((s) => s.schoolId === SCHOOL_B_ID)).toBe(true)
  })

  it('rapid alternating transactions maintain isolation', async () => {
    // 10 rapid alternations between scope A and scope B
    for (let i = 0; i < 10; i++) {
      const scope = i % 2 === 0 ? schoolAScope : schoolBScope
      const expectedPrefix = i % 2 === 0 ? 'Student A-' : 'Student B-'

      const students = await rls.withTenantScope(scope, (tx) =>
        tx.student.findMany(),
      )
      expect(students).toHaveLength(5)
      expect(
        students.every((s) => s.fullName.startsWith(expectedPrefix)),
      ).toBe(true)
    }
  })
})
