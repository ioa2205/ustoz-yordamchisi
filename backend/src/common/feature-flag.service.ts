import { Injectable, Logger, type OnModuleInit, type OnModuleDestroy } from '@nestjs/common'
import type { Redis } from 'ioredis'
import { disconnectRedis, reconnectRedis } from '../runtime/reconnect.js'
import { createHash } from 'node:crypto'
import { type FeatureFlag, Role } from '@prisma/client'
import { z } from 'zod'
import { PrismaService } from '../prisma/prisma.service.js'
import { RedisService } from '../redis/redis.service.js'
import type { AuthUser } from './types/auth.types.js'

/** Redis pub/sub channel that busts the in-process flag cache. */
export const FEATURE_FLAG_INVALIDATION_CHANNEL = 'feature-flags:invalidate'

/**
 * Typed cohort targeting rules stored in `FeatureFlag.rolloutCohort`. A user is
 * "in cohort" if they match ANY rule; an empty cohort imposes no restriction.
 */
export const featureFlagCohortSchema = z
  .object({
    userIds: z.array(z.string().min(1)).max(50_000).optional(),
    roles: z.array(z.nativeEnum(Role)).optional(),
    emailDomains: z.array(z.string().min(1)).optional(),
  })
  .strict()
export type FeatureFlagCohort = z.infer<typeof featureFlagCohortSchema>

const CACHE_TTL_MS = 60_000

interface CacheEntry {
  flag: FeatureFlag | null
  cachedAt: number
}

/**
 * Evaluates feature flags. Reads from a 60s in-memory cache; the admin flag
 * endpoints publish on {@link FEATURE_FLAG_INVALIDATION_CHANNEL} to bust it
 * across instances immediately.
 *
 * Evaluation order: killSwitch → enabled → cohort filter → percentage rollout
 * (deterministic per `userId + key`, so a user's bucket is stable as the
 * percentage ramps).
 */
@Injectable()
export class FeatureFlagService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FeatureFlagService.name)
  private readonly cache = new Map<string, CacheEntry>()
  private subscriber: Redis | undefined

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      const sub = this.redis.client.duplicate()
      this.subscriber = sub
      await sub.subscribe(FEATURE_FLAG_INVALIDATION_CHANNEL)
      sub.on('message', (_channel, message) => {
        if (message === 'all') this.cache.clear()
        else this.cache.delete(message)
      })
    } catch (err) {
      this.logger.warn(
        { err: err instanceof Error ? err.message : String(err) },
        'feature-flag invalidation subscriber unavailable; falling back to TTL',
      )
    }
  }

  async pauseForIdle(): Promise<void> {
    if (this.subscriber) await disconnectRedis(this.subscriber)
  }

  async resumeAfterIdle(): Promise<void> {
    // Invalidation messages can arrive while the subscriber is disconnected.
    this.cache.clear()
    if (this.subscriber) await reconnectRedis(this.subscriber)
  }

  async onModuleDestroy(): Promise<void> {
    await this.pauseForIdle()
  }

  async isEnabled(
    key: string,
    user: Pick<AuthUser, 'userId' | 'role' | 'email'>,
  ): Promise<boolean> {
    const flag = await this.loadFlag(key)
    if (!flag) return false
    if (flag.killSwitch) return false
    if (!flag.enabled) return false

    const cohort = this.parseCohort(flag.rolloutCohort)
    if (cohort && this.hasRules(cohort) && !this.matchesCohort(cohort, user)) {
      return false
    }
    if (flag.rolloutPercent >= 100) return true
    if (flag.rolloutPercent <= 0) return false
    return this.bucket(user.userId, key) < flag.rolloutPercent
  }

  /** Drop a cache entry locally (the admin service also publishes for peers). */
  invalidate(key: string | 'all'): void {
    if (key === 'all') this.cache.clear()
    else this.cache.delete(key)
  }

  private async loadFlag(key: string): Promise<FeatureFlag | null> {
    const cached = this.cache.get(key)
    if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) return cached.flag
    const flag = await this.prisma.featureFlag.findUnique({ where: { key } })
    this.cache.set(key, { flag, cachedAt: Date.now() })
    return flag
  }

  private parseCohort(raw: unknown): FeatureFlagCohort | null {
    if (raw === null || raw === undefined) return null
    const parsed = featureFlagCohortSchema.safeParse(raw)
    return parsed.success ? parsed.data : null
  }

  private hasRules(c: FeatureFlagCohort): boolean {
    return Boolean(c.userIds?.length || c.roles?.length || c.emailDomains?.length)
  }

  private matchesCohort(
    c: FeatureFlagCohort,
    user: Pick<AuthUser, 'userId' | 'role' | 'email'>,
  ): boolean {
    if (c.userIds?.includes(user.userId)) return true
    if (c.roles?.includes(user.role)) return true
    if (c.emailDomains?.some((d) => user.email.toLowerCase().endsWith(`@${d.toLowerCase()}`))) {
      return true
    }
    return false
  }

  /** Deterministic 0–99 bucket from `userId + key`. */
  private bucket(userId: string, key: string): number {
    const hex = createHash('sha256').update(`${userId}:${key}`).digest('hex').slice(0, 8)
    return parseInt(hex, 16) % 100
  }
}
