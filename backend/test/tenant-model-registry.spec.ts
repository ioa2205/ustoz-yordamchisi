/**
 * Phase 3 — the stamping registry must cover every RLS-protected table.
 *
 * `TENANT_MODELS` drives both write-stamping and the fail-closed check in the
 * tenant Prisma proxy. If a table gains an RLS policy but is missing from the
 * set, its writes silently go unstamped — the exact failure this phase exists
 * to prevent. This test reads the Phase 2 migration and the Prisma schema
 * directly, so it needs no database and cannot drift.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { TENANT_MODELS } from '../src/prisma/tenant-models.js'

const here = dirname(fileURLToPath(import.meta.url))
const backendRoot = join(here, '..')

const RLS_MIGRATION = join(
  backendRoot,
  'prisma/migrations/20260624000001_phase2_rls_policies/migration.sql',
)
const SCHEMA = join(backendRoot, 'prisma/schema.prisma')

/** Table names carrying `tenant_isolation_policy`, straight from the migration. */
function policyTables(): string[] {
  const sql = readFileSync(RLS_MIGRATION, 'utf8')
  const matches = sql.matchAll(/CREATE POLICY tenant_isolation_policy ON "([A-Za-z]+)"/g)
  return [...matches].map((m) => m[1] as string)
}

/** Prisma models declaring a `schoolId` field. */
function modelsWithSchoolId(): string[] {
  const schema = readFileSync(SCHEMA, 'utf8')
  const out: string[] = []
  let current: string | null = null
  for (const line of schema.split(/\r?\n/)) {
    const model = /^model\s+(\w+)\s*\{/.exec(line)
    if (model) current = model[1] as string
    else if (/^\}/.test(line)) current = null
    else if (current && /^\s+schoolId\s/.test(line)) out.push(current)
  }
  return out
}

/** `Classroom` → `classroom`, `AiUsageEvent` → `aiUsageEvent`. */
function toDelegate(table: string): string {
  return table.charAt(0).toLowerCase() + table.slice(1)
}

describe('TENANT_MODELS registry', () => {
  it('covers every table with an RLS tenant policy', () => {
    const expected = policyTables().map(toDelegate).sort()
    const missing = expected.filter((m) => !TENANT_MODELS.has(m))
    expect(missing).toEqual([])
  })

  it('contains nothing that lacks an RLS policy', () => {
    const allowed = new Set(policyTables().map(toDelegate))
    const extra = [...TENANT_MODELS].filter((m) => !allowed.has(m))
    expect(extra).toEqual([])
  })

  it('every registered model actually has a schoolId column to stamp', () => {
    const withSchoolId = new Set(modelsWithSchoolId().map(toDelegate))
    const unstampable = [...TENANT_MODELS].filter((m) => !withSchoolId.has(m))
    expect(unstampable).toEqual([])
  })

  it('is the size the plan calls for (33 tenant tables)', () => {
    expect(TENANT_MODELS.size).toBe(33)
  })
})
