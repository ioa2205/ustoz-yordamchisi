import { Injectable, Logger } from '@nestjs/common'
import { EnvService } from '../../../config/env.service.js'
import { PrismaService } from '../../../prisma/prisma.service.js'
import { RedisService } from '../../../redis/redis.service.js'
import { QueueName } from '../../jobs/queues.js'
import { QueuesService } from '../ops/queues.service.js'
import type { AiCostsResult, AiBudgetOverrideResult, AiTopUser } from './ai-ops.types.js'

const DAY_MS = 24 * 60 * 60 * 1000
const BUDGET_OVERRIDE_TTL_SECONDS = 7 * 24 * 60 * 60

/** Redis key holding a one-day AI budget override. */
export const aiBudgetOverrideKey = (date: string): string => `ai:budget:override:${date}`

@Injectable()
export class AiOpsService {
  private readonly logger = new Logger(AiOpsService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly env: EnvService,
    private readonly queues: QueuesService,
  ) {}

  /** Aggregated AI cost from the pre-computed `AiUsageDaily` roll-up table. */
  async costs(range: string, groupBy: 'feature' | 'model' | 'user'): Promise<AiCostsResult> {
    const start = this.rangeStart(range)
    const where = { day: { gte: start } }
    const _sum = {
      costUsd: true,
      inputTokens: true,
      outputTokens: true,
      callCount: true,
    } as const

    let rows: AiCostsResult['rows']
    if (groupBy === 'feature') {
      const g = await this.prisma.aiUsageDaily.groupBy({ by: ['feature'], _sum, where })
      rows = g.map((r) => this.toRow(r.feature, r._sum))
    } else if (groupBy === 'model') {
      const g = await this.prisma.aiUsageDaily.groupBy({ by: ['model'], _sum, where })
      rows = g.map((r) => this.toRow(r.model, r._sum))
    } else {
      const g = await this.prisma.aiUsageDaily.groupBy({ by: ['userId'], _sum, where })
      rows = g.map((r) => this.toRow(r.userId ?? 'anonymous', r._sum))
    }
    rows.sort((a, b) => b.costUsd - a.costUsd)
    return {
      range,
      groupBy,
      totalCostUsd: Math.round(rows.reduce((s, r) => s + r.costUsd, 0) * 1e6) / 1e6,
      rows,
    }
  }

  /** Top users by AI cost over the range. */
  async topUsers(range: string, limit: number): Promise<AiTopUser[]> {
    const start = this.rangeStart(range)
    const grouped = await this.prisma.aiUsageDaily.groupBy({
      by: ['userId'],
      _sum: { costUsd: true, callCount: true },
      where: { day: { gte: start }, userId: { not: null } },
      orderBy: { _sum: { costUsd: 'desc' } },
      take: limit,
    })
    const userIds = grouped
      .map((g) => g.userId)
      .filter((id): id is string => id !== null)
    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, email: true },
    })
    const emails = new Map(users.map((u) => [u.id, u.email]))
    return grouped.map((g) => ({
      userId: g.userId,
      email: g.userId ? (emails.get(g.userId) ?? null) : null,
      costUsd: Number(g._sum.costUsd ?? 0),
      callCount: g._sum.callCount ?? 0,
    }))
  }

  /** Active prompt version per feature — read from the AI service config. */
  async promptVersions(): Promise<{ available: boolean; versions: unknown }> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 3_000)
    try {
      const res = await fetch(`${this.env.get('AI_SERVICE_URL')}/v1/config/prompt-versions`, {
        headers: { authorization: `Bearer ${this.env.get('AI_INTERNAL_TOKEN')}` },
        signal: controller.signal,
      })
      if (!res.ok) return { available: false, versions: [] }
      return { available: true, versions: await res.json() }
    } catch (err) {
      this.logger.warn(
        { err: err instanceof Error ? err.message : String(err) },
        'ai-service prompt-versions unavailable',
      )
      return { available: false, versions: [] }
    } finally {
      clearTimeout(timer)
    }
  }

  /** Re-enqueue a failed AI-generation job. */
  retryJob(jobId: string): Promise<{ retried: true }> {
    return this.queues.retryJob(QueueName.AiGeneration, jobId)
  }

  /** Bump the AI daily budget for a single day (stored as a Redis override). */
  async overrideBudget(
    date: string,
    newBudgetUsd: number,
    reason: string,
  ): Promise<AiBudgetOverrideResult> {
    const result: AiBudgetOverrideResult = {
      date,
      newBudgetUsd,
      reason,
      setAt: new Date().toISOString(),
    }
    await this.redis.setJson(aiBudgetOverrideKey(date), result, BUDGET_OVERRIDE_TTL_SECONDS)
    return result
  }

  private rangeStart(range: string): Date {
    const days = Math.min(365, Math.max(1, parseInt(range, 10) || 30))
    const start = new Date(Date.now() - days * DAY_MS)
    start.setUTCHours(0, 0, 0, 0)
    return start
  }

  private toRow(
    key: string,
    sum:
      | {
          costUsd?: { toString(): string } | null
          inputTokens?: number | null
          outputTokens?: number | null
          callCount?: number | null
        }
      | undefined,
  ): AiCostsResult['rows'][number] {
    return {
      key,
      costUsd: Number(sum?.costUsd ?? 0),
      inputTokens: sum?.inputTokens ?? 0,
      outputTokens: sum?.outputTokens ?? 0,
      callCount: sum?.callCount ?? 0,
    }
  }
}
