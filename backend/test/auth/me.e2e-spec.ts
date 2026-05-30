import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'

describe('GET /api/v1/auth/me (e2e)', () => {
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

  it('returns the sanitized user for a valid token', async () => {
    const user = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${user.accessToken}`)

    expect(res.status).toBe(200)
    expect(res.body.user.email).toBe(user.email)
    expect(res.body.user).not.toHaveProperty('passwordHash')
  })

  it('returns 401 UNAUTHORIZED without a token', async () => {
    const res = await supertest(app.getHttpServer()).get('/api/v1/auth/me')
    expect(res.status).toBe(401)
    expect(res.body.error.code).toBe('UNAUTHORIZED')
  })

  it('returns 401 with a malformed token', async () => {
    const res = await supertest(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer not.a.real.jwt')

    expect(res.status).toBe(401)
  })
})
