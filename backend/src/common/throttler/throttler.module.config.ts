import { Module } from '@nestjs/common'
import { ThrottlerModule, type ThrottlerModuleOptions } from '@nestjs/throttler'
import { RedisThrottlerStorage } from './redis-throttler.storage.js'
import { RedisModule } from '../../redis/redis.module.js'

const ONE_MINUTE_MS = 60_000

/**
 * Wraps `RedisThrottlerStorage` so `ThrottlerModule.forRootAsync` can pull it
 * via its own `inject` list.
 */
@Module({
  imports: [RedisModule],
  providers: [RedisThrottlerStorage],
  exports: [RedisThrottlerStorage],
})
class ThrottlerStorageModule {}

/**
 * Named throttling buckets. `@Throttle({ <name>: { limit, ttl } })` selects the bucket.
 * - default: 60 req/min per IP (applied as global default).
 * - auth:    10 req/min per IP (Phase 3 wires this onto /auth/*).
 * - ai:      30 req/min per userId (Phase 5 wires this onto AI gateway).
 *
 * TTL is in milliseconds in @nestjs/throttler v6.
 */
@Module({
  imports: [
    ThrottlerStorageModule,
    ThrottlerModule.forRootAsync({
      imports: [ThrottlerStorageModule],
      inject: [RedisThrottlerStorage],
      useFactory: (storage: RedisThrottlerStorage): ThrottlerModuleOptions => ({
        throttlers: [
          { name: 'default', limit: 60, ttl: ONE_MINUTE_MS },
          { name: 'auth', limit: 10, ttl: ONE_MINUTE_MS },
          { name: 'ai', limit: 30, ttl: ONE_MINUTE_MS },
        ],
        storage,
      }),
    }),
  ],
  exports: [ThrottlerModule],
})
export class AppThrottlerModule {}
