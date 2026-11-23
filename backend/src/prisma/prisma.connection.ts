import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { PrismaClient } from '@prisma/client'

/**
 * The real database connection.
 *
 * Phase 3 splits what used to be a single `PrismaService` in two:
 *
 *  - `PrismaConnection` (this class) is the un-proxied client. It owns the
 *    connection lifecycle and is what `RlsContextService` opens transactions
 *    on — it must not route through the tenant proxy, or `withTenantScope`
 *    would recurse into itself.
 *  - `PrismaService` is now provided as a *tenant-scoped proxy* over this
 *    connection (see `tenant-prisma.factory.ts`). Application services keep
 *    injecting `PrismaService` and are unaffected.
 *
 * Use this class directly only for genuinely global work that must run without
 * a tenant scope.
 */
@Injectable()
export class PrismaConnection extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaConnection.name)
  private connected = false
  private connecting: Promise<void> | undefined

  constructor() {
    // Phase 3 runs *every* read inside an interactive transaction so the RLS
    // scope travels with it (see tenant-prisma.factory.ts). That makes
    // transaction start a hot path: a page that fans out a dozen queries needs
    // a dozen pool checkouts at once. Prisma's 2s default `maxWait` surfaces
    // that contention as "Unable to start a transaction in the given time"
    // rather than as a slightly slower page, so we give it real headroom.
    // Pool size itself is set with `connection_limit` on DATABASE_URL.
    super({
      transactionOptions: {
        maxWait: Number(process.env.PRISMA_TX_MAX_WAIT_MS ?? 15_000),
        timeout: Number(process.env.PRISMA_TX_TIMEOUT_MS ?? 20_000),
      },
    })
  }

  /**
   * Idempotent: Nest calls this once for this provider and once more via the
   * `PrismaService` proxy, which forwards to the same instance.
   */
  async onModuleInit(): Promise<void> {
    await this.resumeAfterIdle()
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.connected) return
    this.connected = false
    await this.$disconnect()
    this.logger.log('Prisma disconnected.')
  }

  async resumeAfterIdle(): Promise<void> {
    if (this.connected) return
    this.connecting ??= this.connectWithRetry().finally(() => { this.connecting = undefined })
    await this.connecting
  }

  private async connectWithRetry(): Promise<void> {
    // A sleeping DB may refuse its first connection. Reconnect only; callers'
    // writes and transactions are never retried by this loop.
    const deadline = Date.now() + 30_000
    for (let attempt = 0; ; attempt += 1) {
      try {
        await this.$connect()
        this.connected = true
        this.logger.log('Prisma connected.')
        return
      } catch (error) {
        const code = (error as { errorCode?: string; code?: string }).errorCode ?? (error as { code?: string }).code
        if (!['P1001', 'P1002', 'P1017'].includes(code ?? '') || Date.now() >= deadline) throw error
        await new Promise((resolve) => setTimeout(resolve, Math.min(250 * 2 ** attempt, 2_000)))
      }
    }
  }
}
