import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, strongPassword, uniqueEmail } from '../helpers/auth.helpers.js'

describe('POST /api/v1/auth/register (e2e)', () => {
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

  it('registers a user, sets cookies, returns access token + user', async () => {
    const email = uniqueEmail()
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: strongPassword(), fullName: 'Test User' })

    expect(res.status).toBe(201)
    expect(res.body.accessToken).toEqual(expect.any(String))
    expect(res.body.expiresIn).toBeGreaterThan(0)
    expect(res.body.user.email).toBe(email)
    expect(res.body.user.role).toBe('TEACHER')
    expect(res.body.user.fullName).toBe('Test User')

    const cookies = res.headers['set-cookie'] as unknown as string[] | string | undefined
    const list = Array.isArray(cookies) ? cookies : cookies ? [cookies] : []
    const joined = list.join(';')
    expect(joined).toMatch(/ta_refresh=/)
    expect(joined).toMatch(/ta_access=/)
  })

  it('rejects a weak password', async () => {
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: uniqueEmail(), password: 'short', fullName: 'Test' })

    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
  })

  it('rejects a malformed email', async () => {
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: 'not-an-email', password: strongPassword(), fullName: 'Test' })

    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
  })

  it('rejects a duplicate email with EMAIL_CONFLICT', async () => {
    const email = uniqueEmail()
    await supertest(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: strongPassword(), fullName: 'Test' })

    const res = await supertest(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: strongPassword(), fullName: 'Test 2' })

    expect(res.status).toBe(409)
    expect(res.body.error.code).toBe('EMAIL_CONFLICT')
  })

  it('rejects missing fields', async () => {
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: uniqueEmail() })

    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
  })
})
