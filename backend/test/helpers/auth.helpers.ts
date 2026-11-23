import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import supertest from 'supertest'
import { PrismaService } from '../../src/prisma/prisma.service.js'
import { RedisService } from '../../src/redis/redis.service.js'

const STRONG_PASSWORD = 'TestPass!2345Xyz'

export function strongPassword(): string {
  return STRONG_PASSWORD
}

/** Generates a unique email per test run so suites are independent. */
export function uniqueEmail(prefix = 'user'): string {
  return `${prefix}+${Date.now()}-${Math.random().toString(36).slice(2, 8)}@test.local`
}

export async function purgeAuthState(app: NestFastifyApplication): Promise<void> {
  const prisma = app.get(PrismaService)
  const redis = app.get(RedisService)
  // Order matters: delete dependent rows first.
  await prisma.refreshToken.deleteMany({})
  await prisma.session.deleteMany({})
  await prisma.profile.deleteMany({})
  await prisma.userPreferences.deleteMany({})
  // `AdminAuditLog.adminId` is a RESTRICT FK to `User`, so any audit rows left
  // by an admin suite block the user deletion below. The table also has an
  // append-only `BEFORE DELETE` trigger (`DELETE` → P0001); a row-level trigger
  // does not fire on `TRUNCATE`, so the table is truncated instead.
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "AdminAuditLog" CASCADE')
  await prisma.user.deleteMany({
    where: { email: { contains: '@test.local' } },
  })
  // Clear Redis keys we own.
  const client = redis.client
  for (const pattern of [
    'sess:*',
    'refresh:*',
    'oauth:google:state:*',
    'pwreset:*',
    'emailverify:*',
    'phone:throttle:*',
    'throttle:*',
    'user:*:devices',
    'user:*:lastSeen',
    'ws:throttle:*',
  ]) {
    const keys = await client.keys(pattern)
    if (keys.length > 0) await client.del(...keys)
  }
}

export interface RegisteredUser {
  email: string
  password: string
  accessToken: string
  refreshCookie: string
  csrfCookie: string
  userId: string
}

export async function registerAndLogin(
  app: NestFastifyApplication,
  emailOverride?: string,
): Promise<RegisteredUser> {
  const email = emailOverride ?? uniqueEmail()
  const password = strongPassword()
  const res = await supertest(app.getHttpServer())
    .post('/api/v1/auth/register')
    .send({ email, password, fullName: 'Test User' })

  if (res.status !== 201) {
    throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`)
  }
  const cookies = parseCookies(res)
  return {
    email,
    password,
    accessToken: res.body.accessToken,
    refreshCookie: cookies.ta_refresh ?? '',
    csrfCookie: cookies.ta_csrf ?? '',
    userId: res.body.user.id,
  }
}

export function parseCookies(res: supertest.Response): Record<string, string> {
  const setCookie = res.headers['set-cookie'] as string[] | string | undefined
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : []
  const out: Record<string, string> = {}
  for (const line of list) {
    const pair = line.split(';')[0]
    if (!pair) continue
    const idx = pair.indexOf('=')
    if (idx === -1) continue
    out[pair.slice(0, idx).trim()] = pair.slice(idx + 1).trim()
  }
  return out
}
