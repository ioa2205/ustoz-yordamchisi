import type { PrismaService } from './prisma.service.js'
import type { RlsContextService, RlsTransactionClient } from './rls-context.service.js'
import type { TenantContextService, TenantContextStore } from './tenant-context.service.js'
import { TENANT_MODELS } from './tenant-models.js'
import { applyTenantWriteRules } from './tenant-stamp.js'

/**
 * Phase 3 — the tenant-scoped Prisma client.
 *
 * Services keep injecting `PrismaService` and keep calling
 * `this.prisma.student.findMany()`. What changes is what that call does:
 *
 *  - **Reads** run inside an RLS transaction carrying the request's scope, so
 *    Postgres — not application code — decides which rows are visible. No
 *    `where: { schoolId }` is added here; that is the database's job.
 *  - **Writes** get `schoolId` stamped from the server-side scope before the
 *    query is issued (see `tenant-stamp.ts`).
 *  - **Unscoped access** to a tenant table throws, rather than quietly running
 *    without isolation.
 *
 * Scope is per *unit of work*, not per request: a standalone query opens its
 * own short transaction, and an explicit `$transaction(...)` opens one that
 * nested calls join. This matters because some request handlers (ClassScribe
 * chunk transcription) await multi-second AI calls between queries — a
 * request-wide transaction would pin a Postgres connection for that whole time.
 *
 * Non-tenant models (`User`, `Permission`, `AdminAuditLog`, …) pass straight
 * through to the base client untouched.
 */

type AnyFn = (...args: unknown[]) => unknown
type ModelDelegate = Record<string, AnyFn | undefined>

/**
 * Looks up one operation on a Prisma model delegate. A missing operation means
 * a caller invoked something Prisma does not expose (typo, or a fluent-API
 * chain this proxy does not forward), which should fail loudly.
 */
function delegateOperation(
  client: RlsTransactionClient,
  model: string,
  operation: string,
): AnyFn {
  const delegate = client[model as keyof RlsTransactionClient] as unknown as ModelDelegate
  const fn = delegate?.[operation]
  if (typeof fn !== 'function') {
    throw new Error(`Unsupported Prisma operation: ${model}.${operation}()`)
  }
  return fn.bind(delegate) as AnyFn
}

/**
 * Wraps one model delegate so every operation stamps its writes and runs on
 * `resolveClient()` — either the ambient transaction or a fresh scoped one.
 */
function createModelProxy(
  model: string,
  store: (operation: string) => TenantContextStore,
  runScoped: <T>(
    scope: TenantContextStore,
    fn: (tx: RlsTransactionClient) => Promise<T>,
  ) => Promise<T>,
): ModelDelegate {
  return new Proxy({} as ModelDelegate, {
    get(_target, operation: string) {
      return (args: unknown) => {
        const current = store(operation)
        const finalArgs = applyTenantWriteRules(model, operation, args, current.scope)

        // Already inside a unit of work — join it rather than nesting.
        if (current.tx) {
          return delegateOperation(current.tx, model, operation)(finalArgs)
        }

        return runScoped(
          current,
          (tx) => delegateOperation(tx, model, operation)(finalArgs) as Promise<unknown>,
        )
      }
    },
  })
}

/**
 * Wraps a raw transaction client so writes issued through the `tx` handed to
 * `$transaction(async (tx) => …)` are stamped too. Without this, any write
 * inside an explicit transaction would bypass stamping entirely.
 */
function createTxProxy(
  tx: RlsTransactionClient,
  store: TenantContextStore,
): RlsTransactionClient {
  return new Proxy(tx as object, {
    get(target, prop: string) {
      if (TENANT_MODELS.has(prop)) {
        return createModelProxy(
          prop,
          () => ({ ...store, tx }),
          // Unreachable: `store.tx` is set, so the model proxy joins it.
          (_scope, fn) => fn(tx),
        )
      }
      const value = Reflect.get(target, prop) as unknown
      return typeof value === 'function' ? (value as AnyFn).bind(target) : value
    },
  }) as RlsTransactionClient
}

/**
 * Builds the client that is provided under the `PrismaService` token.
 *
 * `base` is the real, un-proxied connection. It stays available to
 * `RlsContextService` (which must open transactions without recursing through
 * this proxy) and to genuinely global code paths.
 */
export function createTenantPrisma(
  base: PrismaService,
  tenant: TenantContextService,
  rls: RlsContextService,
): PrismaService {
  const runScoped = <T>(
    current: TenantContextStore,
    fn: (tx: RlsTransactionClient) => Promise<T>,
  ): Promise<T> => rls.withTenantScope(current.scope, fn)

  return new Proxy(base as object, {
    get(target, prop: string) {
      if (TENANT_MODELS.has(prop)) {
        return createModelProxy(
          prop,
          (operation) => tenant.require(prop, operation),
          runScoped,
        )
      }

      if (prop === '$transaction') {
        return (arg: unknown, options?: unknown) => {
          const current = tenant.get()

          // The array form is only meaningful for *global* tables. Its
          // elements are built before `$transaction` runs, and for a tenant
          // model this proxy would already have turned each one into its own
          // scoped transaction — so they would not be atomic. Every remaining
          // array-form call site (RolePermission sync, AiUsageDaily rollup)
          // touches global tables only; tenant writes use the callback form.
          if (Array.isArray(arg) || !current) {
            return (target as PrismaService).$transaction(
              arg as never,
              options as never,
            )
          }

          const callback = arg as (tx: RlsTransactionClient) => Promise<unknown>

          // Join an already-open unit of work.
          if (current.tx) return callback(createTxProxy(current.tx, current))

          return rls.withTenantScope(current.scope, (tx) =>
            tenant.runWithTx(current, tx, () =>
              callback(createTxProxy(tx, current)),
            ),
          )
        }
      }

      const value = Reflect.get(target, prop) as unknown
      return typeof value === 'function' ? (value as AnyFn).bind(target) : value
    },
  }) as PrismaService
}
