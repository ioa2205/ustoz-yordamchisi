import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { registerAndLogin } from '../helpers/auth.helpers.js'
import { RuntimeService } from '../../src/runtime/runtime.service.js'
import { RuntimeResources } from '../../src/runtime/runtime-resources.js'
import { EnvService } from '../../src/config/env.service.js'
import { RedisService } from '../../src/redis/redis.service.js'
import { RedisAdapterService } from '../../src/modules/realtime/redis-adapter.service.js'
import { PrismaConnection } from '../../src/prisma/prisma.connection.js'
import { PrismaClient } from '@prisma/client'
import { Redis } from 'ioredis'

describe('full API idle lifecycle and saved sessions', () => {
  let app: NestFastifyApplication
  let runtime: RuntimeService
  let redisObserver: Redis
  let dbObserver: PrismaClient
  let otherRedisClients: number
  let otherDbClients: number

  async function dbClientCount(): Promise<number> {
    const result = await dbObserver.$queryRaw<Array<{ count: bigint }>>`
      SELECT count(*)::bigint AS count FROM pg_stat_activity
      WHERE datname=current_database() AND backend_type='client backend'
    `
    return Number(result[0]?.count)
  }

  beforeAll(async () => {
    if (!process.env.DATABASE_URL?.includes('127.0.0.1:55432/ustoz_test')) {
      throw new Error('Idle lifecycle tests require isolated ustoz_test on localhost:55432')
    }
    if (new URL(process.env.REDIS_URL ?? '').port !== '56379')
      throw new Error('Isolated Redis required')
    redisObserver = new Redis(process.env.REDIS_URL!)
    dbObserver = new PrismaClient()
    otherRedisClients = ((await redisObserver.client('LIST')) as string).trim().split('\n').length
    otherDbClients = await dbClientCount()
    runtime = new RuntimeService({
      get: (key: string) => (key === 'IDLE_MODE_ENABLED' ? true : 10_000),
    } as EnvService)
    app = await createTestApp({
      configure: (builder) => builder.overrideProvider(RuntimeService).useValue(runtime),
    })
    await app.get(RedisAdapterService).initialize()
    runtime.initialize(await RuntimeResources.create(app))
  })

  afterAll(async () => {
    await app?.close()
    await Promise.all([redisObserver?.quit(), dbObserver?.$disconnect()])
  })

  it('releases the real pool/Redis, then authenticates an existing bearer and refresh cookie without login', async () => {
    const user = await registerAndLogin(app)
    await vi.waitFor(() => expect(runtime.config().state).toBe('idle'), {
      timeout: 18_000,
      interval: 100,
    })
    expect(app.get(RedisService).client.status).toBe('end')
    await vi.waitFor(
      async () => {
        const clients = ((await redisObserver.client('LIST')) as string)
          .trim()
          .split('\n')
          .map((line) => {
            const fields = Object.fromEntries(line.split(' ').map((value) => value.split('=')))
            return { name: fields.name, cmd: fields.cmd, flags: fields.flags }
          })
        expect(clients, JSON.stringify(clients)).toHaveLength(otherRedisClients)
      },
      { timeout: 2_000 },
    )
    expect(await dbClientCount()).toBe(otherDbClients)

    // These observability reads must not reconnect dependencies or start workers.
    expect((await app.inject({ url: '/health/live' })).statusCode).toBe(200)
    expect((await app.inject({ url: '/api/v1/runtime/config' })).json()).toMatchObject({
      state: 'idle',
    })
    expect(app.get(RedisService).client.status).toBe('end')

    const me = await app.inject({
      url: '/api/v1/users/me',
      headers: { authorization: `Bearer ${user.accessToken}` },
    })
    expect(me.statusCode).toBe(200)
    expect(runtime.config().state).toBe('active')
    expect(app.get(RedisService).client.status).toBe('ready')
    expect(await app.get(PrismaConnection).$queryRaw`SELECT 1 AS alive`).toEqual([{ alive: 1 }])

    const refreshed = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      headers: {
        cookie: `ta_refresh=${user.refreshCookie}; ta_csrf=${user.csrfCookie}`,
        'x-csrf-token': user.csrfCookie,
      },
    })
    expect(refreshed.statusCode).toBe(200)
    expect(refreshed.json().accessToken).toEqual(expect.any(String))
    expect(
      refreshed.cookies.some(
        (cookie) => cookie.name === 'ta_refresh' && cookie.value !== user.refreshCookie,
      ),
    ).toBe(true)
  })
})
