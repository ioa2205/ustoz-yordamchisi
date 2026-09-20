import { Injectable, Logger } from '@nestjs/common'
import { AsyncLocalStorage } from 'node:async_hooks'
import type { AuthUser } from '../common/types/auth.types.js'
import { PrismaConnection } from './prisma.connection.js'
import { resolveTenantScope } from './resolve-tenant-scope.js'
import type { RlsTransactionClient } from './rls-context.service.js'
import type { TenantScope } from './rls-context.types.js'

/**
 * What is ambient for the current async execution context.
 *
 * `tx` is non-null only while a unit of work is already open (an explicit
 * `prisma.$transaction(...)`). When it is null, each individual Prisma
 * operation opens its own short RLS transaction — see
 * {@link ../prisma/tenant-prisma.factory.ts}.
 */
export interface TenantContextStore {
  scope: TenantScope
  tx: RlsTransactionClient | null
  /** Why this scope was established — used in audit records and error text. */
  origin: string
}

/**
 * Phase 3 — ambient tenant scope, carried on `AsyncLocalStorage`.
 *
 * Every entry point into the application establishes a scope exactly once:
 *
 *  - HTTP requests → `TenantScopeInterceptor` (from `req.user`)
 *  - BullMQ jobs   → `runForUser` (from the job payload's userId)
 *  - WebSockets    → `runForUser` (from the handshake-authenticated user)
 *  - System tasks  → `runAsSystem` (explicit, logged, ministry scope)
 *
 * Anything that reaches a tenant table without a scope throws rather than
 * silently querying unscoped. That fail-closed default is the point: a missing
 * scope must be a loud bug, never a silent cross-tenant read.
 */
@Injectable()
export class TenantContextService {
  private readonly logger = new Logger(TenantContextService.name)
  private readonly als = new AsyncLocalStorage<TenantContextStore>()

  // The raw connection: resolving a job's scope must itself run unscoped, and
  // `User` is not an RLS-protected table.
  constructor(private readonly connection: PrismaConnection) {}

  /** The ambient store, or `undefined` outside any scope. */
  get(): TenantContextStore | undefined {
    return this.als.getStore()
  }

  /**
   * The ambient scope, or a thrown error naming the model that was reached
   * unscoped. Called by the tenant Prisma proxy before every tenant-table
   * operation.
   */
  require(model: string, operation: string): TenantContextStore {
    const store = this.als.getStore()
    if (!store) {
      throw new Error(
        `Tenant scope missing: ${model}.${operation}() was called outside any tenant scope. ` +
          `Wrap the entry point in TenantContextService.runForUser()/runAsSystem(), ` +
          `or use the raw client if this table is genuinely global.`,
      )
    }
    return store
  }

  /** Run `fn` with an explicit scope. Prefer the named helpers below. */
  run<T>(scope: TenantScope, origin: string, fn: () => Promise<T>): Promise<T> {
    return this.als.run({ scope, tx: null, origin }, fn)
  }

  /**
   * Establish the scope for the remainder of the current async context,
   * without wrapping a callback.
   *
   * Used by `TenantScopeInterceptor`: an interceptor returns an Observable, so
   * there is no callback that cleanly encloses the handler's async work.
   * `enterWith` is the same primitive `nestjs-cls` uses for this case — each
   * request runs in its own async context, so the store does not bleed across
   * requests.
   */
  enter(scope: TenantScope, origin: string): void {
    this.als.enterWith({ scope, tx: null, origin })
  }

  /** Run `fn` with the scope derived from an authenticated user. */
  runForUser<T>(user: AuthUser, origin: string, fn: () => Promise<T>): Promise<T> {
    return this.run(resolveTenantScope(user), origin, fn)
  }

  /**
   * Run `fn` with the scope of the user a background job belongs to.
   *
   * Queue payloads carry a `userId` but no JWT, so the scope is read from the
   * database rather than from the job — a payload could be stale or forged
   * from a replayed job, and the school a user belongs to is server state.
   *
   * @throws if the user no longer exists; a job whose owner is gone must not
   * fall back to an unscoped write.
   */
  async runForUserId<T>(userId: string, origin: string, fn: () => Promise<T>): Promise<T> {
    const user = await this.connection.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, role: true, schoolId: true, regionId: true },
    })
    if (!user) {
      throw new Error(`Cannot establish tenant scope for ${origin}: user ${userId} not found.`)
    }

    return this.run(
      resolveTenantScope({
        userId: user.id,
        email: user.email,
        role: user.role,
        sessionId: `job:${origin}`,
        schoolId: user.schoolId ?? undefined,
        regionId: user.regionId ?? undefined,
      }),
      origin,
      fn,
    )
  }

  /**
   * Run `fn` scoped to one school.
   *
   * For system-triggered jobs that identify their work by a tenant row rather
   * than by a user — risk recompute, for instance, is queued per classroom.
   * The caller resolves the school from the raw connection first, because the
   * lookup itself cannot be tenant-scoped.
   */
  runForSchoolId<T>(schoolId: string, origin: string, fn: () => Promise<T>): Promise<T> {
    return this.run({ scope: 'school', schoolId, regionId: null }, origin, fn)
  }

  /** Resolve which school a classroom belongs to, without a scope. */
  async schoolIdForClassroom(classroomId: string): Promise<string> {
    const row = await this.connection.classroom.findUnique({
      where: { id: classroomId },
      select: { schoolId: true },
    })
    if (!row?.schoolId) {
      throw new Error(`Cannot establish tenant scope: classroom ${classroomId} has no schoolId.`)
    }
    return row.schoolId
  }

  /**
   * Run `fn` with ministry (all-schools) scope for a genuinely system-level
   * task — scheduled rollups, cross-school maintenance jobs.
   *
   * Deliberately verbose and logged: every call site is a place where tenant
   * isolation is intentionally widened, so it should be greppable and rare.
   */
  runAsSystem<T>(reason: string, fn: () => Promise<T>): Promise<T> {
    this.logger.log({ reason }, 'tenant_scope_system')
    return this.run({ scope: 'ministry', schoolId: null, regionId: null }, `system:${reason}`, fn)
  }

  /**
   * Re-enter the ambient scope with `tx` published, so nested Prisma calls
   * join the open unit of work instead of opening their own transaction.
   */
  runWithTx<T>(store: TenantContextStore, tx: RlsTransactionClient, fn: () => Promise<T>): Promise<T> {
    return this.als.run({ ...store, tx }, fn)
  }
}
