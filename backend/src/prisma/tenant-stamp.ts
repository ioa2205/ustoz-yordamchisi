import type { TenantScope } from './rls-context.types.js'

/**
 * Phase 3 — server-side `schoolId` stamping.
 *
 * These are pure functions so the write rules can be unit-tested without a
 * database. The tenant Prisma proxy applies them to every write against a
 * model in {@link ./tenant-models.ts}.
 *
 * Two rules, and only two:
 *  1. A create always gets its `schoolId` from the request scope — never from
 *     the client. A client-supplied value is overwritten, not trusted.
 *  2. An update may never carry `schoolId` at all. Changing it would move a row
 *     between tenants, which no application flow is permitted to do.
 */

/** Thrown when a write cannot be attributed to exactly one school. */
export class TenantStampError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TenantStampError'
  }
}

type WriteData = Record<string, unknown>

/**
 * Returns `data` with `schoolId` set from `scope`.
 *
 * Under `school` scope the value is forced to the request's school. Under
 * `region`/`ministry` scope there is no single implied school, so the caller
 * must have supplied one explicitly — otherwise the write is ambiguous and is
 * rejected rather than guessed at.
 */
function stampOne(model: string, data: WriteData, scope: TenantScope): WriteData {
  if (scope.scope === 'school') {
    if (!scope.schoolId) {
      throw new TenantStampError(
        `Cannot create ${model}: the request is school-scoped but the user has no schoolId.`,
      )
    }
    return { ...data, schoolId: scope.schoolId }
  }

  // region / ministry — no implied school.
  const supplied = data.schoolId
  if (typeof supplied !== 'string' || supplied.length === 0) {
    throw new TenantStampError(
      `Cannot create ${model} under '${scope.scope}' scope without an explicit schoolId. ` +
        `Ministry- and region-scoped writes must name the school they are writing into.`,
    )
  }
  return data
}

function isPlainObject(value: unknown): value is WriteData {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Applies {@link stampOne} to a create payload, which Prisma allows to be a
 * single object (`create`) or an array (`createMany`).
 */
function stampPayload(model: string, payload: unknown, scope: TenantScope): unknown {
  if (Array.isArray(payload)) {
    return payload.map((row) =>
      isPlainObject(row) ? stampOne(model, row, scope) : row,
    )
  }
  if (isPlainObject(payload)) return stampOne(model, payload, scope)
  return payload
}

/**
 * Rejects an update payload that tries to set `schoolId`.
 *
 * This is deliberately a throw rather than a silent strip: no current flow
 * writes `schoolId` on update, so one appearing means either a bug or an
 * attempt to move a row across tenants. Both should be loud.
 */
function assertNoReassignment(model: string, payload: unknown): void {
  const rows = Array.isArray(payload) ? payload : [payload]
  for (const row of rows) {
    if (isPlainObject(row) && 'schoolId' in row) {
      throw new TenantStampError(
        `Cannot update ${model}.schoolId: moving a row between schools is not permitted.`,
      )
    }
  }
}

/**
 * Returns `args` with tenant rules applied for `operation`.
 *
 * `upsert` is both a create and an update, so it is stamped on `create` and
 * checked on `update`.
 */
export function applyTenantWriteRules(
  model: string,
  operation: string,
  args: unknown,
  scope: TenantScope,
): unknown {
  if (!isPlainObject(args)) return args

  switch (operation) {
    case 'create':
    case 'createMany':
    case 'createManyAndReturn':
      return { ...args, data: stampPayload(model, args.data, scope) }

    case 'upsert':
      assertNoReassignment(model, args.update)
      return { ...args, create: stampPayload(model, args.create, scope) }

    case 'update':
    case 'updateMany':
    case 'updateManyAndReturn':
      assertNoReassignment(model, args.data)
      return args

    default:
      return args
  }
}
