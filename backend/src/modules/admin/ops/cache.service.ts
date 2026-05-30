import { Injectable } from '@nestjs/common'
import { RedisService } from '../../../redis/redis.service.js'
import type { CacheStats } from './ops.types.js'

/** Redis cache inspection + scoped key purging. */
@Injectable()
export class CacheService {
  constructor(private readonly redis: RedisService) {}

  async stats(): Promise<CacheStats> {
    const info = this.parseInfo(await this.redis.client.info())
    const used = Number(info.used_memory ?? 0)
    const max = Number(info.maxmemory ?? 0)
    const hits = Number(info.keyspace_hits ?? 0)
    const misses = Number(info.keyspace_misses ?? 0)
    return {
      usedMemory: info.used_memory_human ?? '0',
      usedMemoryBytes: used,
      maxMemoryBytes: max,
      usedMemoryPercent: max > 0 ? Math.round((used / max) * 10000) / 100 : null,
      connectedClients: Number(info.connected_clients ?? 0),
      keyspaceHits: hits,
      keyspaceMisses: misses,
      hitRate: hits + misses > 0 ? Math.round((hits / (hits + misses)) * 10000) / 100 : null,
    }
  }

  /** Delete keys matching a scoped pattern via SCAN (never blocks Redis). */
  async deleteKeys(pattern: string): Promise<{ deleted: number }> {
    let cursor = '0'
    let deleted = 0
    do {
      const [next, keys] = await this.redis.client.scan(
        cursor,
        'MATCH',
        pattern,
        'COUNT',
        200,
      )
      cursor = next
      if (keys.length > 0) deleted += await this.redis.client.del(...keys)
    } while (cursor !== '0')
    return { deleted }
  }

  private parseInfo(info: string): Record<string, string> {
    const out: Record<string, string> = {}
    for (const line of info.split('\n')) {
      if (line.startsWith('#') || !line.includes(':')) continue
      const idx = line.indexOf(':')
      out[line.slice(0, idx).trim()] = line.slice(idx + 1).trim()
    }
    return out
  }
}
