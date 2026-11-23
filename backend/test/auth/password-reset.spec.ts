import { createHash } from 'node:crypto'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { resetDb } from '../helpers/test-db.js'
import { registerAndLogin, strongPassword, uniqueEmail } from '../helpers/auth.helpers.js'
import { authHeader } from '../helpers/auth.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'
import { RedisService } from '../../src/redis/redis.service.js'
import { EmailService } from '../../src/modules/notifications/email/email.service.js'

const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex')

describe('auth password reset (e2e)', () => {
  let app: NestFastifyApplication
  let prisma: PrismaService
  let redis: RedisService

  beforeAll(async () => {
    app = await createTestApp()
    prisma = app.get(PrismaService)
    redis = app.get(RedisService)
  })

  beforeEach(async () => {
    await resetDb(app)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  afterAll(async () => {
    await app.close()
  })

  const server = () => app.getHttpServer()

  it('queues no email for an unknown address and returns 202 queued', async () => {
    const sendSpy = vi.spyOn(EmailService.prototype, 'send').mockResolvedValue('mock-job')

    const res = await supertest(server())
      .post('/api/v1/auth/password/forgot')
      .send({ email: uniqueEmail('nobody') })

    expect(res.status).toBe(202)
    expect(res.body).toEqual({ status: 'queued' })
    expect(sendSpy).not.toHaveBeenCalled()
  })

  it('stores a hashed token, updates password, verifies email, revokes sessions, and burns the token', async () => {
    const user = await registerAndLogin(app)
    const beforeUser = await prisma.user.findUnique({ where: { id: user.userId } })
    expect(beforeUser?.emailVerifiedAt).toBeNull()

    const sendSpy = vi.spyOn(EmailService.prototype, 'send').mockResolvedValue('mock-job')

    const forgot = await supertest(server())
      .post('/api/v1/auth/password/forgot')
      .send({ email: user.email })

    expect(forgot.status).toBe(202)
    expect(forgot.body).toEqual({ status: 'queued' })
    expect(sendSpy).toHaveBeenCalledOnce()

    const [template, args] = sendSpy.mock.calls[0]!
    expect(template).toBe('password-reset')
    expect(args.to).toBe(user.email)
    const resetUrl = new URL(String(args.props?.url))
    expect(resetUrl.pathname).toBe('/reset-password')
    const token = resetUrl.searchParams.get('token')
    expect(token).toBeTruthy()

    const redisKey = `pwreset:${sha256(token!)}`
    const stored = await redis.getJson<{ userId: string }>(redisKey)
    expect(stored).toEqual({ userId: user.userId })

    // Existing session works prior to reset.
    const meBefore = await supertest(server())
      .get('/api/v1/auth/me')
      .set(...authHeader(user.accessToken))
    expect(meBefore.status).toBe(200)

    const newPassword = 'ResetNew!Pass9876'
    const reset = await supertest(server())
      .post('/api/v1/auth/password/reset')
      .send({ token, password: newPassword })

    expect(reset.status).toBe(200)
    expect(reset.body).toEqual({ status: 'ok' })

    // Single-use token removed from Redis.
    await expect(redis.getJson(redisKey)).resolves.toBeNull()

    // Password hash changed and email verified.
    const afterUser = await prisma.user.findUnique({ where: { id: user.userId } })
    expect(afterUser?.passwordHash).not.toBe(beforeUser?.passwordHash)
    expect(afterUser?.emailVerifiedAt).not.toBeNull()

    // Old access and refresh tokens are revoked.
    const meAfter = await supertest(server())
      .get('/api/v1/auth/me')
      .set(...authHeader(user.accessToken))
    expect(meAfter.status).toBe(401)

    const refreshAfter = await supertest(server())
      .post('/api/v1/auth/refresh')
      .set('Cookie', `ta_refresh=${user.refreshCookie}; ta_csrf=${user.csrfCookie}`)
      .set('x-csrf-token', user.csrfCookie)
    expect(refreshAfter.status).toBe(401)

    // Old password fails; new password logs in.
    const oldLogin = await supertest(server())
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: user.password })
    expect(oldLogin.status).toBe(401)

    const newLogin = await supertest(server())
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: newPassword })
    expect(newLogin.status).toBe(200)
    expect(newLogin.body.accessToken).toEqual(expect.any(String))

    // Reusing the same token fails with 400.
    const reuse = await supertest(server())
      .post('/api/v1/auth/password/reset')
      .send({ token, password: strongPassword() })
    expect(reuse.status).toBe(400)
    expect(reuse.body.error.code).toBe('TOKEN_INVALID_OR_EXPIRED')
  })

  it('rejects an unknown or expired token with 400 TOKEN_INVALID_OR_EXPIRED', async () => {
    const res = await supertest(server())
      .post('/api/v1/auth/password/reset')
      .send({ token: 'does-not-exist', password: strongPassword() })

    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('TOKEN_INVALID_OR_EXPIRED')
  })
})
