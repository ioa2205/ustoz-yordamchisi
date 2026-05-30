import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { registerAndLogin } from '../helpers/auth.helpers.js'
import { auth, createAdmin, purgeAdminState } from '../helpers/admin.helpers.js'

const EXPORTS = '/api/v1/admin/exports'
const JOB_STATES = ['pending', 'active', 'completed', 'failed', 'unknown']

describe('Admin CSV exports (e2e)', () => {
  let app: NestFastifyApplication

  beforeAll(async () => {
    app = await createTestApp()
  })
  beforeEach(async () => {
    await purgeAdminState(app)
  })
  afterAll(async () => {
    await app.close()
  })

  it('enqueues a user export and exposes a pollable job status', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')

    const res = await supertest(app.getHttpServer())
      .post(`${EXPORTS}/users`)
      .set(...auth(admin.accessToken))
      .send({ filter: { role: 'TEACHER' } })
    expect(res.status).toBe(200)
    expect(typeof res.body.jobId).toBe('string')

    const status = await supertest(app.getHttpServer())
      .get(`${EXPORTS}/${res.body.jobId}`)
      .set(...auth(admin.accessToken))
    expect(status.status).toBe(200)
    expect(status.body.jobId).toBe(res.body.jobId)
    expect(JOB_STATES).toContain(status.body.status)
  })

  it('enqueues an AI-usage export', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')

    const res = await supertest(app.getHttpServer())
      .post(`${EXPORTS}/ai-usage`)
      .set(...auth(admin.accessToken))
      .send({ filter: {} })
    expect(res.status).toBe(200)
    expect(typeof res.body.jobId).toBe('string')
  })

  it('accepts a request with no filter body', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')

    const res = await supertest(app.getHttpServer())
      .post(`${EXPORTS}/users`)
      .set(...auth(admin.accessToken))
      .send({})
    expect(res.status).toBe(200)
    expect(typeof res.body.jobId).toBe('string')
  })

  it('reports `unknown` for a job id that does not exist', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')

    const res = await supertest(app.getHttpServer())
      .get(`${EXPORTS}/does-not-exist-${Date.now()}`)
      .set(...auth(admin.accessToken))
    expect(res.status).toBe(200)
    expect(res.body.status).toBe('unknown')
  })

  it('denies a non-admin user', async () => {
    const teacher = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .post(`${EXPORTS}/users`)
      .set(...auth(teacher.accessToken))
      .send({})
    expect(res.status).toBe(403)
  })
})
