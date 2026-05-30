import { Injectable } from '@nestjs/common'
import { EnvService } from '../../../config/env.service.js'
import { PrismaService } from '../../../prisma/prisma.service.js'
import { RedisService } from '../../../redis/redis.service.js'
import { ADMIN_ANOMALY_STREAM } from '../common/admin-events.js'
import { CacheService } from '../ops/cache.service.js'
import { DbService } from '../ops/db.service.js'
import { QueuesService } from '../ops/queues.service.js'
import type {
  AnomalyEntry,
  DailyMetricData,
  DashboardOverview,
  SystemHealth,
  TrendsResult,
} from './dashboard.types.js'

const DAY_MS = 24 * 60 * 60 * 1000
const HEALTH_CACHE_MS = 5_000

@Injectable()
export class DashboardService {
  private healthCache: { value: SystemHealth; at: number } | null = null

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly env: EnvService,
    private readonly queues: QueuesService,
    private readonly cache: CacheService,
    private readonly db: DbService,
  ) {}

  async overview(): Promise<DashboardOverview> {
    const now = new Date()
    const since24 = new Date(now.getTime() - DAY_MS)
    const since7 = new Date(now.getTime() - 7 * DAY_MS)
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))

    const [total, last24h, last7d, latest, aiCost, topFeatures, classroomsLive] =
      await Promise.all([
        this.prisma.user.count(),
        this.prisma.user.count({ where: { createdAt: { gte: since24 } } }),
        this.prisma.user.count({ where: { createdAt: { gte: since7 } } }),
        this.prisma.dailyMetric.findFirst({ orderBy: { date: 'desc' } }),
        this.prisma.aiUsageEvent.aggregate({
          _sum: { estimatedCostUsd: true },
          where: { createdAt: { gte: monthStart } },
        }),
        this.prisma.aiUsageEvent.groupBy({
          by: ['feature'],
          _count: { _all: true },
          where: { createdAt: { gte: since7 } },
          orderBy: { _count: { feature: 'desc' } },
          take: 5,
        }),
        this.prisma.classroom.count({ where: { deletedAt: null } }),
      ])

    const data = (latest?.data ?? {}) as DailyMetricData
    return {
      users: { total, last24h, last7d },
      activeUsers: { dau: data.dau ?? 0, wau: data.wau ?? 0, mau: data.mau ?? 0 },
      activeClassrooms: data.activeClassrooms ?? classroomsLive,
      aiSpendMtdUsd: Number(aiCost._sum.estimatedCostUsd ?? 0),
      topFeatures: topFeatures.map((f) => ({ feature: f.feature, count: f._count._all })),
      errorRate: data.errors ?? 0,
      p95Ms: data.p95Ms ?? 0,
      metricsAsOf: latest?.date.toISOString() ?? null,
    }
  }

  async trends(metric: string, range: string): Promise<TrendsResult> {
    const days = Math.min(365, Math.max(1, parseInt(range, 10) || 30))
    const start = new Date(Date.now() - days * DAY_MS)
    const rows = await this.prisma.dailyMetric.findMany({
      where: { date: { gte: start } },
      orderBy: { date: 'asc' },
    })
    return {
      metric,
      range,
      points: rows.map((r) => ({
        date: r.date.toISOString().slice(0, 10),
        value: (r.data as DailyMetricData)[metric] ?? 0,
      })),
    }
  }

  /** Live system health, cached 5s to bound the cost of frequent polling. */
  async systemHealth(): Promise<SystemHealth> {
    if (this.healthCache && Date.now() - this.healthCache.at < HEALTH_CACHE_MS) {
      return this.healthCache.value
    }
    const [queues, cacheStats, connections, ai] = await Promise.all([
      this.queues.summary().catch(() => []),
      this.cache.stats().catch(() => null),
      this.db.connections().catch(() => ({ total: 0, byState: {} })),
      this.checkAiHealth(),
    ])
    const value: SystemHealth = {
      queues,
      deadLetterTotal: queues.reduce((sum, q) => sum + q.deadLetter, 0),
      redis: {
        usedMemory: cacheStats?.usedMemory ?? 'n/a',
        usedMemoryPercent: cacheStats?.usedMemoryPercent ?? null,
      },
      postgres: { connections: connections.total },
      aiService: ai,
      // Sentry issue counts are surfaced in Phase 20's observability work.
      sentry: { recentIssues: null },
      checkedAt: new Date().toISOString(),
    }
    this.healthCache = { value, at: Date.now() }
    return value
  }

  /** Recent anomaly detections written by the `detect-anomalies` job. */
  async anomalies(): Promise<AnomalyEntry[]> {
    try {
      const entries = (await this.redis.client.xrevrange(
        ADMIN_ANOMALY_STREAM,
        '+',
        '-',
        'COUNT',
        100,
      )) as Array<[string, string[]]>
      return entries.map(([id, fields]) => {
        const map: Record<string, string> = {}
        for (let i = 0; i < fields.length; i += 2) map[fields[i] ?? ''] = fields[i + 1] ?? ''
        return {
          id,
          at: map.at ?? new Date().toISOString(),
          kind: map.kind ?? 'unknown',
          severity: map.severity ?? 'info',
          detail: map.detail ?? '',
        }
      })
    } catch {
      return []
    }
  }

  private async checkAiHealth(): Promise<{ healthy: boolean; detail: string }> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 3_000)
    try {
      const res = await fetch(`${this.env.get('AI_SERVICE_URL')}/v1/health`, {
        signal: controller.signal,
      })
      return { healthy: res.ok, detail: `HTTP ${res.status}` }
    } catch (err) {
      return { healthy: false, detail: err instanceof Error ? err.message : 'unreachable' }
    } finally {
      clearTimeout(timer)
    }
  }
}
