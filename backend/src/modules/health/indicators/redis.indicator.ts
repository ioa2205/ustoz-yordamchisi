import { Injectable } from '@nestjs/common'
import { HealthCheckError, HealthIndicator, type HealthIndicatorResult } from '@nestjs/terminus'
import { RedisService } from '../../../redis/redis.service.js'

@Injectable()
export class RedisHealthIndicator extends HealthIndicator {
  constructor(private readonly redis: RedisService) {
    super()
  }

  async isHealthy(key = 'redis'): Promise<HealthIndicatorResult> {
    const start = process.hrtime.bigint()
    try {
      const pong = await this.redis.ping()
      const latencyMs = Number(process.hrtime.bigint() - start) / 1_000_000
      if (pong !== 'PONG') {
        throw new Error(`Unexpected PING response: ${pong}`)
      }
      return this.getStatus(key, true, { latencyMs: Math.round(latencyMs * 100) / 100 })
    } catch (err) {
      const latencyMs = Number(process.hrtime.bigint() - start) / 1_000_000
      throw new HealthCheckError(
        'Redis check failed',
        this.getStatus(key, false, {
          latencyMs: Math.round(latencyMs * 100) / 100,
          error: (err as Error).message,
        }),
      )
    }
  }
}
