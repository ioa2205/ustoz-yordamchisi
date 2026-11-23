import { createHash, randomBytes } from 'node:crypto'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { resetDb } from '../helpers/test-db.js'
import { registerAndLogin } from '../helpers/auth.helpers.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'
import { RedisService } from '../../src/redis/redis.service.js'
import { EmailProducer } from '../../src/modules/jobs/producers/email.producer.js'
import { AdminUsersService } from '../../src/modules/admin/users/users.service.js'

const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex')

describe('auth email verification (e2e)', () => {
  let app: NestFastifyApplication
  let prisma: PrismaService
  let redis: RedisService
  let adminUsers: AdminUsersService
  let emailProducer: EmailProducer

  beforeAll(async () => {
    app = await createTestApp()
    prisma = app.get(PrismaService)
    redis = app.get(RedisService)
    adminUsers = app.get(AdminUsersService)
    emailProducer = app.get(EmailProducer)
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

  it('verifies email from a valid Redis token, burns it, and rejects reuse', async () => {
    const user = await registerAndLogin(app)
    const token = randomBytes(32).toString('base64url')
    const key = `emailverify:${sha256(token)}`
    await redis.setJson(key, { userId: user.userId }, 24 * 60 * 60)

    const res = await supertest(server())
      .post('/api/v1/auth/email/verify')
      .send({ token })

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ status: 'ok' })

    const updated = await prisma.user.findUnique({ where: { id: user.userId } })
    expect(updated?.emailVerifiedAt).not.toBeNull()
    await expect(redis.getJson(key)).resolves.toBeNull()

    const reuse = await supertest(server())
      .post('/api/v1/auth/email/verify')
      .send({ token })

    expect(reuse.status).toBe(400)
    expect(reuse.body.error.code).toBe('TOKEN_INVALID_OR_EXPIRED')
  })

  it('verifies a token produced by AdminUsersService.resendVerification', async () => {
    const user = await registerAndLogin(app)
    const enqueueSpy = vi.spyOn(emailProducer, 'enqueue').mockResolvedValue('mock-job')

    const result = await adminUsers.resendVerification(user.userId)
    expect(result).toEqual({ email: user.email, sent: 'email' })
    expect(enqueueSpy).toHaveBeenCalledOnce()

    const job = enqueueSpy.mock.calls[0]![0]
    expect(job.template).toBe('verify-email')
    const verifyUrl = new URL(String(job.props?.url))
    expect(verifyUrl.pathname).toBe('/verify-email')
    const token = verifyUrl.searchParams.get('token')
    expect(token).toBeTruthy()

    const verify = await supertest(server())
      .post('/api/v1/auth/email/verify')
      .send({ token })

    expect(verify.status).toBe(200)
    expect(verify.body).toEqual({ status: 'ok' })

    const updated = await prisma.user.findUnique({ where: { id: user.userId } })
    expect(updated?.emailVerifiedAt).not.toBeNull()
  })

  it('rejects unknown or malformed verification tokens with 400', async () => {
    const missing = await supertest(server())
      .post('/api/v1/auth/email/verify')
      .send({ token: 'unknown-verify-token' })
    expect(missing.status).toBe(400)
    expect(missing.body.error.code).toBe('TOKEN_INVALID_OR_EXPIRED')

    const empty = await supertest(server())
      .post('/api/v1/auth/email/verify')
      .send({ token: '' })
    expect(empty.status).toBe(400)
    expect(empty.body.error.code).toBe('VALIDATION_ERROR')

    const tooLong = await supertest(server())
      .post('/api/v1/auth/email/verify')
      .send({ token: 'x'.repeat(201) })
    expect(tooLong.status).toBe(400)
    expect(tooLong.body.error.code).toBe('VALIDATION_ERROR')
  })
})
