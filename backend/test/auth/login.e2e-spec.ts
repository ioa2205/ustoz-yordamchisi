import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { UserStatus } from '@prisma/client'
import { createTestApp } from '../helpers/create-test-app.js'
import {
  purgeAuthState,
  registerAndLogin,
  strongPassword,
  uniqueEmail,
} from '../helpers/auth.helpers.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

describe('POST /api/v1/auth/login (e2e)', () => {
  let app: NestFastifyApplication

  beforeAll(async () => {
    app = await createTestApp()
  })

  beforeEach(async () => {
    await purgeAuthState(app)
  })

  afterAll(async () => {
    await app.close()
  })

  it('logs in with valid credentials and returns access token', async () => {
    const user = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: user.password })

    expect(res.status).toBe(200)
    expect(res.body.accessToken).toEqual(expect.any(String))
    expect(res.body.user.email).toBe(user.email)
  })

  it('rejects an incorrect password with INVALID_CREDENTIALS', async () => {
    const user = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: 'WrongPass!12345' })

    expect(res.status).toBe(401)
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS')
  })

  it('rejects an unknown email with INVALID_CREDENTIALS', async () => {
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: uniqueEmail('unknown'), password: strongPassword() })

    expect(res.status).toBe(401)
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS')
  })

  it('rejects a suspended account with ACCOUNT_SUSPENDED', async () => {
    const user = await registerAndLogin(app)
    await app
      .get(PrismaService)
      .user.update({ where: { id: user.userId }, data: { status: UserStatus.SUSPENDED } })

    const res = await supertest(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: user.password })

    expect(res.status).toBe(403)
    expect(res.body.error.code).toBe('ACCOUNT_SUSPENDED')
  })
})
