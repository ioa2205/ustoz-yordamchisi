import { Inject, Injectable } from '@nestjs/common'
import type { Redis as RedisType } from 'ioredis'
import { REDIS_CLIENT } from './redis.constants.js'

@Injectable()
export class RedisService {
  constructor(@Inject(REDIS_CLIENT) public readonly client: RedisType) {}

  async ping(): Promise<string> {
    return this.client.ping()
  }

  async getJson<T>(key: string): Promise<T | null> {
    const raw = await this.client.get(key)
    if (raw === null) return null
    return JSON.parse(raw) as T
  }

  async setJson(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    const serialized = JSON.stringify(value)
    if (ttlSeconds && ttlSeconds > 0) {
      await this.client.set(key, serialized, 'EX', ttlSeconds)
    } else {
      await this.client.set(key, serialized)
    }
  }

  async incrWithTtl(key: string, ttlSeconds: number): Promise<number> {
    const pipeline = this.client.multi()
    pipeline.incr(key)
    pipeline.expire(key, ttlSeconds, 'NX')
    const results = await pipeline.exec()
    if (!results || results.length === 0) {
      throw new Error('Redis pipeline returned no results')
    }
    const [incrErr, incrResult] = results[0] ?? []
    if (incrErr) throw incrErr
    return Number(incrResult)
  }

  async del(key: string): Promise<number> {
    return this.client.del(key)
  }
}
