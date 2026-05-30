import { afterAll, beforeAll, describe, it } from 'vitest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import supertest from 'supertest'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin, type RegisteredUser } from '../helpers/auth.helpers.js'

describe('files size limits', () => {
  let app: NestFastifyApplication
  let user: RegisteredUser

  beforeAll(async () => {
    app = await createTestApp()
    await purgeAuthState(app)
    user = await registerAndLogin(app)
  })

  afterAll(async () => {
    await purgeAuthState(app)
    await app.close()
  })

  it('rejects uploads above the per-kind cap at request time', async () => {
    await supertest(app.getHttpServer())
      .post('/api/v1/files/upload-url')
      .set('authorization', `Bearer ${user.accessToken}`)
      .send({ kind: 'avatar', contentType: 'image/png', sizeBytes: 3 * 1024 * 1024 + 1 })
      .expect(413)
  })
})
