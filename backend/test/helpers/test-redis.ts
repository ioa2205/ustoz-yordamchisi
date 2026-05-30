import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { Redis as RedisType } from 'ioredis'
import { RedisService } from '../../src/redis/redis.service.js'

/**
 * Redis isolation helpers.
 *
 * The application shares a single, un-prefixed ioredis client (see
 * `redis.module.ts`), so we cannot transparently namespace the keys it writes
 * from the test side. Two complementary tools are provided instead:
 *
 *  1. {@link testKeyPrefix} — a unique prefix a test can use for keys *it*
 *     writes directly, so concurrent-looking specs never collide.
 *  2. {@link flushAppRedis} — clears the app-owned key families between tests.
 *     This consolidates the pattern list that `purgeAuthState` cleared inline,
 *     so cross-test auth/throttle bleed is wiped in one place.
 */

/** Key families the application owns; cleared by {@link flushAppRedis}. */
export const APP_REDIS_KEY_PATTERNS: readonly string[] = [
  'sess:*',
  'refresh:*',
  'oauth:google:state:*',
  'phone:throttle:*',
  'throttle:*',
  'ws:throttle:*',
  'user:*:devices',
  'user:*:lastSeen',
  'eskiz:token',
]

/** A unique prefix for keys a single test writes, e.g. `test:gradebook:ab12cd:`. */
export function testKeyPrefix(label = 'test'): string {
  return `test:${label}:${Math.random().toString(36).slice(2, 8)}:`
}

/** SCAN + DEL every key matching `pattern` (non-blocking, batched). */
export async function deleteByPattern(client: RedisType, pattern: string): Promise<number> {
  let cursor = '0'
  let deleted = 0
  do {
    const [next, keys] = await client.scan(cursor, 'MATCH', pattern, 'COUNT', 200)
    cursor = next
    if (keys.length > 0) deleted += await client.del(...keys)
  } while (cursor !== '0')
  return deleted
}

/** Clears all {@link APP_REDIS_KEY_PATTERNS} plus any extra patterns supplied. */
export async function flushAppRedis(
  app: NestFastifyApplication,
  extraPatterns: readonly string[] = [],
): Promise<void> {
  const client = app.get(RedisService).client
  for (const pattern of [...APP_REDIS_KEY_PATTERNS, ...extraPatterns]) {
    await deleteByPattern(client, pattern)
  }
}
