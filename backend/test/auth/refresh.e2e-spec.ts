import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { parseCookies, purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'

describe('POST /api/v1/auth/refresh (e2e)', () => {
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

  it('rotates the refresh token and returns a new access token', async () => {
    const user = await registerAndLogin(app)

    const res = await supertest(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', `ta_refresh=${user.refreshCookie}; ta_csrf=${user.csrfCookie}`)
      .set('x-csrf-token', user.csrfCookie)

    expect(res.status).toBe(200)
    expect(res.body.accessToken).toEqual(expect.any(String))
    const cookies = parseCookies(res)
    expect(cookies.ta_refresh).toBeTruthy()
    expect(cookies.ta_refresh).not.toBe(user.refreshCookie)
  })

  it('detects reuse: replaying an old refresh token revokes the family', async () => {
    const user = await registerAndLogin(app)
    const csrf = user.csrfCookie
    const oldRefresh = user.refreshCookie

    const ok = await supertest(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', `ta_refresh=${oldRefresh}; ta_csrf=${csrf}`)
      .set('x-csrf-token', csrf)
    expect(ok.status).toBe(200)
    const newRefresh = parseCookies(ok).ta_refresh

    // Replay the OLD refresh — must reject with REFRESH_TOKEN_REUSED.
    const replay = await supertest(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', `ta_refresh=${oldRefresh}; ta_csrf=${csrf}`)
      .set('x-csrf-token', csrf)
    expect(replay.status).toBe(401)
    expect(replay.body.error.code).toBe('REFRESH_TOKEN_REUSED')

    // The legitimate session is also revoked — the new refresh must now fail.
    const afterReuse = await supertest(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', `ta_refresh=${newRefresh}; ta_csrf=${csrf}`)
      .set('x-csrf-token', csrf)
    expect(afterReuse.status).toBe(401)
    expect(['REFRESH_TOKEN_REVOKED', 'REFRESH_TOKEN_REUSED', 'REFRESH_TOKEN_INVALID']).toContain(
      afterReuse.body.error.code,
    )
  })

  it('rejects refresh without CSRF header', async () => {
    const user = await registerAndLogin(app)

    const res = await supertest(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', `ta_refresh=${user.refreshCookie}; ta_csrf=${user.csrfCookie}`)

    expect(res.status).toBe(403)
    expect(['CSRF_TOKEN_MISSING', 'CSRF_TOKEN_INVALID']).toContain(res.body.error.code)
  })

  it('rejects refresh without refresh cookie', async () => {
    const user = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', `ta_csrf=${user.csrfCookie}`)
      .set('x-csrf-token', user.csrfCookie)

    expect(res.status).toBe(401)
    expect(res.body.error.code).toBe('REFRESH_TOKEN_INVALID')
  })
})
