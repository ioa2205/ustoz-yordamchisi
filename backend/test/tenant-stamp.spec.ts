/**
 * Phase 3 — write-stamping rules.
 *
 * Pure unit tests: no database, no Nest container. They pin the two rules the
 * tenant Prisma proxy enforces on every write to a tenant table:
 *
 *  1. creates take `schoolId` from the server-side scope, never the client;
 *  2. updates may never carry `schoolId` at all.
 */
import { describe, expect, it } from 'vitest'
import { applyTenantWriteRules, TenantStampError } from '../src/prisma/tenant-stamp.js'
import type { TenantScope } from '../src/prisma/rls-context.types.js'

const schoolScope: TenantScope = {
  scope: 'school',
  schoolId: 'school_a',
  regionId: null,
}
const ministryScope: TenantScope = { scope: 'ministry', schoolId: null, regionId: null }
const regionScope: TenantScope = { scope: 'region', schoolId: null, regionId: 'district_1' }
const schoollessScope: TenantScope = { scope: 'school', schoolId: null, regionId: null }

describe('applyTenantWriteRules — create', () => {
  it('stamps schoolId from the request scope', () => {
    const out = applyTenantWriteRules(
      'student',
      'create',
      { data: { fullName: 'Aziza' } },
      schoolScope,
    ) as { data: { schoolId: string } }
    expect(out.data.schoolId).toBe('school_a')
  })

  it('overwrites a client-supplied schoolId rather than trusting it', () => {
    const out = applyTenantWriteRules(
      'student',
      'create',
      { data: { fullName: 'Aziza', schoolId: 'school_b' } },
      schoolScope,
    ) as { data: { schoolId: string } }
    expect(out.data.schoolId).toBe('school_a')
  })

  it('does not mutate the caller’s args object', () => {
    const args = { data: { fullName: 'Aziza' } }
    applyTenantWriteRules('student', 'create', args, schoolScope)
    expect(args.data).not.toHaveProperty('schoolId')
  })

  it('stamps every row of a createMany array', () => {
    const out = applyTenantWriteRules(
      'enrollment',
      'createMany',
      { data: [{ studentId: 's1' }, { studentId: 's2' }] },
      schoolScope,
    ) as { data: Array<{ schoolId: string }> }
    expect(out.data.map((r) => r.schoolId)).toEqual(['school_a', 'school_a'])
  })

  it('stamps the create branch of an upsert', () => {
    const out = applyTenantWriteRules(
      'libraryFavorite',
      'upsert',
      { where: { id: 'x' }, create: { resourceId: 'r1' }, update: { pinned: true } },
      schoolScope,
    ) as { create: { schoolId: string } }
    expect(out.create.schoolId).toBe('school_a')
  })

  it('rejects a create when the school-scoped user has no school', () => {
    expect(() =>
      applyTenantWriteRules('student', 'create', { data: {} }, schoollessScope),
    ).toThrow(TenantStampError)
  })
})

describe('applyTenantWriteRules — ministry and region scope', () => {
  it('rejects an ambiguous ministry-scoped create', () => {
    expect(() =>
      applyTenantWriteRules('classroom', 'create', { data: { name: 'X' } }, ministryScope),
    ).toThrow(/without an explicit schoolId/)
  })

  it('allows a ministry-scoped create that names its school', () => {
    const out = applyTenantWriteRules(
      'classroom',
      'create',
      { data: { name: 'X', schoolId: 'school_b' } },
      ministryScope,
    ) as { data: { schoolId: string } }
    expect(out.data.schoolId).toBe('school_b')
  })

  it('rejects an ambiguous region-scoped create', () => {
    expect(() =>
      applyTenantWriteRules('classroom', 'create', { data: { name: 'X' } }, regionScope),
    ).toThrow(TenantStampError)
  })
})

describe('applyTenantWriteRules — update', () => {
  it('passes an ordinary update through untouched', () => {
    const args = { where: { id: 'c1' }, data: { name: 'Renamed' } }
    expect(applyTenantWriteRules('classroom', 'update', args, schoolScope)).toBe(args)
  })

  it('refuses to move a row to another school', () => {
    expect(() =>
      applyTenantWriteRules(
        'classroom',
        'update',
        { where: { id: 'c1' }, data: { schoolId: 'school_b' } },
        schoolScope,
      ),
    ).toThrow(/moving a row between schools/)
  })

  it('refuses tenant reassignment via updateMany', () => {
    expect(() =>
      applyTenantWriteRules(
        'student',
        'updateMany',
        { where: {}, data: { schoolId: 'school_b' } },
        schoolScope,
      ),
    ).toThrow(TenantStampError)
  })

  it('refuses tenant reassignment via the update branch of an upsert', () => {
    expect(() =>
      applyTenantWriteRules(
        'attendanceRecord',
        'upsert',
        { where: { id: 'a' }, create: {}, update: { schoolId: 'school_b' } },
        schoolScope,
      ),
    ).toThrow(TenantStampError)
  })
})

describe('applyTenantWriteRules — reads', () => {
  it('leaves read operations alone (RLS handles visibility)', () => {
    const args = { where: { deletedAt: null } }
    expect(applyTenantWriteRules('student', 'findMany', args, schoolScope)).toBe(args)
    expect(applyTenantWriteRules('student', 'count', args, ministryScope)).toBe(args)
    expect(applyTenantWriteRules('student', 'delete', args, schoolScope)).toBe(args)
  })
})
