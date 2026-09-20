import { Module } from '@nestjs/common'
import { ThrottlerModule, type ThrottlerModuleOptions } from '@nestjs/throttler'
import { RedisThrottlerStorage } from './redis-throttler.storage.js'
import { RedisModule } from '../../redis/redis.module.js'

const ONE_MINUTE_MS = 60_000
const TEST_LIMIT = 10_000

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
 * - auth:    10 req/min per IP, on the credential-accepting /auth/* endpoints
 *            only (see SESSION_MAINTENANCE_PATHS below).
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
      useFactory: (storage: RedisThrottlerStorage): ThrottlerModuleOptions => {
        // Tests share an IP and would quickly exhaust production buckets;
        // detect NODE_ENV at factory time (after dotenv has populated env).
        const isTest = process.env.NODE_ENV === 'test'
        return {
          throttlers: [
            { name: 'default', limit: isTest ? TEST_LIMIT : 60, ttl: ONE_MINUTE_MS },
            {
              name: 'auth',
              limit: isTest ? TEST_LIMIT : 10,
              ttl: ONE_MINUTE_MS,
              skipIf: (context) => !isAuthRequest(context.switchToHttp().getRequest()),
            },
            {
              name: 'ai',
              limit: isTest ? TEST_LIMIT : 30,
              ttl: ONE_MINUTE_MS,
              skipIf: (context) => !isAiRequest(context.switchToHttp().getRequest()),
              getTracker: async (req) => req.user?.userId ?? req.user?.id ?? req.ip,
            },
          ],
          storage,
        }
      },
    }),
  ],
  exports: [ThrottlerModule],
})
export class AppThrottlerModule {}

function requestPath(req: { routeOptions?: { url?: string }; url?: string }): string {
  return (req.routeOptions?.url ?? req.url ?? '').split('?')[0] ?? ''
}

/**
 * `/auth/*` endpoints that maintain an *already authenticated* session rather
 * than accepting credentials. They carry no brute-force surface — the caller
 * must already hold a valid session — but the UI calls them often: every
 * namespace socket mints a token on mount, and access tokens rotate
 * transparently. Charging them to the 10/min credential bucket rate-limits
 * ordinary browsing, so they fall through to the 60/min default bucket.
 */
const SESSION_MAINTENANCE_PATHS = new Set(['socket-token', 'refresh', 'session', 'logout'])

function isAuthRequest(req: { routeOptions?: { url?: string }; url?: string }): boolean {
  const path = requestPath(req)
  const match = /^\/(?:api\/v1\/)?auth\/(.*)$/.exec(path)
  if (!match) return false
  return !SESSION_MAINTENANCE_PATHS.has(match[1] ?? '')
}

function isAiRequest(req: { routeOptions?: { url?: string }; url?: string }): boolean {
  const path = requestPath(req)
  return (
    /^\/(?:api\/v1\/)?ai\//.test(path) ||
    /^\/(?:api\/v1\/)?lessons\/generate$/.test(path) ||
    path.endsWith('/refine') ||
    path.endsWith('/scan')
  )
}
