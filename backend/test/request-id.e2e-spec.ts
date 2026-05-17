import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from './helpers/create-test-app.js'

describe('Request ID (e2e)', () => {
  let app: NestFastifyApplication

  beforeAll(async () => {
    app = await createTestApp()
  })

  afterAll(async () => {
    await app.close()
  })

  it('generates an x-request-id when one is absent', async () => {
    const res = await supertest(app.getHttpServer()).get('/health/live')
    expect(res.status).toBe(200)
    const id = res.headers['x-request-id']
    expect(typeof id).toBe('string')
    expect((id as string).length).toBeGreaterThan(10)
  })

  it('echoes a supplied x-request-id back unchanged', async () => {
    const supplied = '01ARZ3NDEKTSV4RRFFQ69G5FAV'
    const res = await supertest(app.getHttpServer())
      .get('/health/live')
      .set('x-request-id', supplied)
    expect(res.status).toBe(200)
    expect(res.headers['x-request-id']).toBe(supplied)
  })

  it('includes the request id in the error envelope', async () => {
    const supplied = '01ARZ3NDEKTSV4RRFFQ69G5XYZ'
    const res = await supertest(app.getHttpServer())
      .get('/api/v1/does-not-exist')
      .set('x-request-id', supplied)
    expect(res.status).toBe(404)
    expect(res.body.error.requestId).toBe(supplied)
    expect(res.headers['x-request-id']).toBe(supplied)
  })
})
