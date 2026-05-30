import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'

describe('POST /api/v1/auth/logout (e2e)', () => {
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

  it('revokes the current session; subsequent /me with the same token 401s', async () => {
    const user = await registerAndLogin(app)

    const logout = await supertest(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .set('Cookie', `ta_refresh=${user.refreshCookie}; ta_csrf=${user.csrfCookie}`)
      .set('x-csrf-token', user.csrfCookie)

    expect(logout.status).toBe(204)

    const me = await supertest(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${user.accessToken}`)

    expect(me.status).toBe(401)
  })
})
