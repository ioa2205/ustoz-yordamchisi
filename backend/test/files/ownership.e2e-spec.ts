import { afterAll, beforeAll, describe, it } from 'vitest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import supertest from 'supertest'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin, type RegisteredUser } from '../helpers/auth.helpers.js'

describe('files ownership', () => {
  let app: NestFastifyApplication
  let userA: RegisteredUser
  let userB: RegisteredUser

  beforeAll(async () => {
    app = await createTestApp()
    await purgeAuthState(app)
    userA = await registerAndLogin(app, 'files-a@test.local')
    userB = await registerAndLogin(app, 'files-b@test.local')
  })

  afterAll(async () => {
    await purgeAuthState(app)
    await app.close()
  })

  it('prevents user B from fetching user A keys', async () => {
    const body = Buffer.from('resource')
    const upload = await supertest(app.getHttpServer())
      .post('/api/v1/files/upload-url')
      .set('authorization', `Bearer ${userA.accessToken}`)
      .send({ kind: 'resource', contentType: 'text/plain', sizeBytes: body.byteLength })
      .expect(201)

    const uploadUrl = new URL(upload.body.uploadUrl)
    await supertest(app.getHttpServer())
      .put(uploadUrl.pathname)
      .set('content-type', 'text/plain')
      .send(body)
      .expect(204)

    await supertest(app.getHttpServer())
      .get(`/api/v1/files/${upload.body.key}/url`)
      .set('authorization', `Bearer ${userB.accessToken}`)
      .expect(403)
  })
})
