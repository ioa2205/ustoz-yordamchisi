import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import supertest from 'supertest'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin, type RegisteredUser } from '../helpers/auth.helpers.js'
import { pngBytes } from '../helpers/files.js'

describe('files signed upload URLs', () => {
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

  it('issues an upload URL, accepts a PUT, and confirms the upload', async () => {
    const body = pngBytes(1024)
    const upload = await supertest(app.getHttpServer())
      .post('/api/v1/files/upload-url')
      .set('authorization', `Bearer ${user.accessToken}`)
      .send({ kind: 'avatar', contentType: 'image/png', sizeBytes: body.byteLength })
      .expect(201)

    const uploadUrl = new URL(upload.body.uploadUrl)
    await supertest(app.getHttpServer())
      .put(uploadUrl.pathname)
      .set('content-type', 'image/png')
      .send(body)
      .expect(204)

    await supertest(app.getHttpServer())
      .post('/api/v1/files/uploaded')
      .set('authorization', `Bearer ${user.accessToken}`)
      .send({ key: upload.body.key })
      .expect(201)
      .expect((res) => {
        expect(res.body).toEqual({ ok: true, scanQueued: true })
      })
  })
})
