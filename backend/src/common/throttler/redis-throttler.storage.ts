import { Inject, Injectable } from '@nestjs/common'
import type { Redis as RedisType } from 'ioredis'
import type { ThrottlerStorage } from '@nestjs/throttler'
import type { ThrottlerStorageRecord } from '@nestjs/throttler/dist/throttler-storage-record.interface.js'
import { REDIS_CLIENT } from '../../redis/redis.constants.js'

/**
 * Redis-backed ThrottlerStorage. Uses INCR + PEXPIRE NX so the TTL is set on
 * the first hit of each window and not extended on subsequent hits.
 *
 * Throttler v6 keeps per-name buckets; we shard by name in the key.
 */
@Injectable()
export class RedisThrottlerStorage implements ThrottlerStorage {
  constructor(@Inject(REDIS_CLIENT) private readonly client: RedisType) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    const storageKey = `throttle:${throttlerName}:${key}`
    const blockKey = `throttle:block:${throttlerName}:${key}`

    const blockedPttl = await this.client.pttl(blockKey)
    if (blockedPttl > 0) {
      return {
        totalHits: limit + 1,
        timeToExpire: Math.ceil(blockedPttl / 1000),
        isBlocked: true,
        timeToBlockExpire: Math.ceil(blockedPttl / 1000),
      }
    }

    const pipeline = this.client.multi()
    pipeline.incr(storageKey)
    pipeline.pexpire(storageKey, ttl, 'NX')
    pipeline.pttl(storageKey)
    const results = await pipeline.exec()
    if (!results) throw new Error('Throttler pipeline failure')

    const totalHits = Number(results[0]?.[1] ?? 0)
    const remainingMs = Number(results[2]?.[1] ?? ttl)
    const timeToExpire = Math.ceil(Math.max(remainingMs, 0) / 1000)

    let isBlocked = false
    let timeToBlockExpire = 0
    if (totalHits > limit && blockDuration > 0) {
      await this.client.pexpire(blockKey, blockDuration, 'NX')
      await this.client.set(blockKey, '1', 'PX', blockDuration, 'NX')
      isBlocked = true
      timeToBlockExpire = Math.ceil(blockDuration / 1000)
    } else if (totalHits > limit) {
      isBlocked = true
      timeToBlockExpire = timeToExpire
    }

    return { totalHits, timeToExpire, isBlocked, timeToBlockExpire }
  }
}
