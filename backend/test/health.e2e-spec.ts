import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { HealthCheckError } from '@nestjs/terminus'
import { createTestApp } from './helpers/create-test-app.js'
import { DatabaseHealthIndicator } from '../src/modules/health/indicators/database.indicator.js'

describe('Health (e2e)', () => {
  describe('with healthy infra', () => {
    let app: NestFastifyApplication

    beforeAll(async () => {
      app = await createTestApp()
    })

    afterAll(async () => {
      await app.close()
    })

    it('GET /api/v1/health → 200 with both checks up', async () => {
      const res = await supertest(app.getHttpServer()).get('/api/v1/health')
      expect(res.status).toBe(200)
      expect(res.body.status).toBe('ok')
      expect(res.body.checks.database.status).toBe('up')
      expect(res.body.checks.redis.status).toBe('up')
      expect(typeof res.body.uptimeSeconds).toBe('number')
    })

    it('GET /api/v1/health/live → 200 ok', async () => {
      const res = await supertest(app.getHttpServer()).get('/health/live')
      expect(res.status).toBe(200)
      expect(res.body).toEqual({ status: 'ok' })
    })

    it('GET /api/v1/health/ready → 200 with checks', async () => {
      const res = await supertest(app.getHttpServer()).get('/api/v1/health/ready')
      expect(res.status).toBe(200)
      expect(res.body.status).toBe('ok')
    })
  })

  describe('with failing database', () => {
    let app: NestFastifyApplication

    beforeAll(async () => {
      app = await createTestApp({
        configure: (b) =>
          b.overrideProvider(DatabaseHealthIndicator).useValue({
            isHealthy: async (key = 'database'): Promise<never> => {
              throw new HealthCheckError('Database check failed', {
                [key]: { status: 'down', error: 'forced failure' },
              })
            },
          }),
      })
    })

    afterAll(async () => {
      await app.close()
    })

    it('GET /api/v1/health → 503 with database down', async () => {
      const res = await supertest(app.getHttpServer()).get('/api/v1/health')
      expect(res.status).toBe(503)
      expect(res.body.checks?.database?.status ?? res.body.error).toBeDefined()
    })
  })
})
