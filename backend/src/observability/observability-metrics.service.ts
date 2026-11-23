import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common'
import { ClassSessionStatus } from '@prisma/client'
import { setBackendGaugeValues } from '@app/observability'
import { PrismaService } from '../prisma/prisma.service.js'
import { TenantContextService } from '../prisma/tenant-context.service.js'
import { RedisService } from '../redis/redis.service.js'

const POLL_INTERVAL_MS = 30_000

@Injectable()
export class ObservabilityMetricsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ObservabilityMetricsService.name)
  private interval: NodeJS.Timeout | undefined
  private previousRedisCommands?: { value: number; at: number }
  private collecting: Promise<void> | undefined

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly tenant: TenantContextService,
  ) {}

  onModuleInit(): void {
    this.resumeAfterIdle()
  }

  resumeAfterIdle(): void {
    if (this.interval) return
    const collect = () => {
      if (this.collecting) return
      this.collecting = this.collect().finally(() => { this.collecting = undefined })
    }
    collect()
    this.interval = setInterval(collect, POLL_INTERVAL_MS)
    this.interval.unref()
  }

  onModuleDestroy(): void {
    if (this.interval) clearInterval(this.interval)
    this.interval = undefined
  }

  async pauseForIdle(): Promise<void> {
    this.onModuleDestroy()
    await this.collecting
  }

  private async collect(): Promise<void> {
    try {
      // Platform-wide gauge: this poller has no user and deliberately counts
      // sessions across every school, so it runs under an explicit ministry
      // scope rather than silently unscoped.
      const [scribeActiveSessions, dbPoolInUse, redisInfo, presenceCount] = await Promise.all([
        this.tenant.runAsSystem('observability:active-sessions', () =>
          this.prisma.classSession.count({ where: { status: ClassSessionStatus.IN_PROGRESS } }),
        ),
        this.activeDatabaseConnections(),
        this.redis.client.info('stats'),
        this.countPresence(),
      ])
      setBackendGaugeValues({
        scribeActiveSessions,
        dbPoolInUse,
        dbPoolLimit: databasePoolLimit(),
        redisOpsPerSecond: this.redisOpsPerSecond(redisInfo),
        presenceCount,
      })
    } catch (err) {
      this.logger.warn(
        { err: err instanceof Error ? err.message : String(err) },
        'observability_metrics_poll_failed',
      )
    }
  }

  private async activeDatabaseConnections(): Promise<number> {
    const rows = await this.prisma.$queryRaw<Array<{ count: bigint }>>`
      SELECT COUNT(*)::bigint AS count
      FROM pg_stat_activity
      WHERE datname = current_database() AND state = 'active'
    `
    return Number(rows[0]?.count ?? 0)
  }

  private async countPresence(): Promise<number> {
    let cursor = '0'
    let count = 0
    const now = Date.now()
    do {
      const [next, keys] = await this.redis.client.scan(cursor, 'MATCH', 'user:*:devices', 'COUNT', 100)
      cursor = next
      if (keys.length > 0) {
        const pipeline = this.redis.client.pipeline()
        for (const key of keys) pipeline.zcount(key, now, '+inf')
        const results = await pipeline.exec()
        for (const result of results ?? []) count += Number(result[1] ?? 0)
      }
    } while (cursor !== '0')
    return count
  }

  private redisOpsPerSecond(info: string): number {
    const total = Number(/^total_commands_processed:(\d+)$/m.exec(info)?.[1] ?? 0)
    const now = Date.now()
    const previous = this.previousRedisCommands
    this.previousRedisCommands = { value: total, at: now }
    if (!previous || now <= previous.at) return 0
    return Math.max(0, (total - previous.value) / ((now - previous.at) / 1_000))
  }
}

function databasePoolLimit(): number {
  try {
    const configured = new URL(process.env.DATABASE_URL ?? '').searchParams.get('connection_limit')
    return configured ? Math.max(1, Number(configured)) : 10
  } catch {
    return 10
  }
}
