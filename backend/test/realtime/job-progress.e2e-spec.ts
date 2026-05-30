import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'
import { AiGatewayClient } from '../../src/modules/ai-gateway/ai-gateway.client.js'
import {
  StubAiGatewayClient,
  VALID_PLAN_RESPONSE,
} from '../jobs/stub-ai-gateway-client.js'
import {
  connectSocket,
  issueSocketToken,
  listenWithRealtime,
  waitForEvent,
} from './helpers.js'

describe('Realtime job progress (e2e)', () => {
  let app: NestFastifyApplication
  let baseUrl: string
  let stub: StubAiGatewayClient
  let prisma: PrismaService

  beforeAll(async () => {
    vi.useRealTimers()
    stub = new StubAiGatewayClient()
    app = await createTestApp({
      configure: (b) => b.overrideProvider(AiGatewayClient).useValue(stub),
    })
    baseUrl = await listenWithRealtime(app)
    prisma = app.get(PrismaService)
  })

  beforeEach(async () => {
    await prisma.aiUsageEvent.deleteMany({})
    await purgeAuthState(app)
    stub.reset()
  })

  afterAll(async () => {
    await app?.close()
  })

  it('pushes BullMQ progress and completed events to the job owner room', async () => {
    const user = await registerAndLogin(app)
    const token = await issueSocketToken(app, user.accessToken)
    const socket = connectSocket(baseUrl, token, '/jobs')
    stub.enqueue({ kind: 'success', body: VALID_PLAN_RESPONSE })

    try {
      await waitForEvent(socket, 'connect')
      const progress = waitForEvent<{ jobId: string; progress: unknown }>(
        socket,
        'progress',
        10_000,
      )
      const completed = waitForEvent<{ jobId: string; result: unknown }>(
        socket,
        'completed',
        15_000,
      )

      const enqRes = await supertest(app.getHttpServer())
        .post('/api/v1/ai/lesson-plan')
        .set('Authorization', `Bearer ${user.accessToken}`)
        .send({
          language: 'en',
          input: {
            subject: 'Math',
            gradeLevel: '5',
            topic: 'fractions',
            durationMinutes: 45,
          },
        })
      expect(enqRes.status).toBe(202)
      const jobId = enqRes.body.jobId as string

      await expect(progress).resolves.toMatchObject({ jobId })
      await expect(completed).resolves.toMatchObject({
        jobId,
        result: { feature: 'lesson-plan' },
      })
    } finally {
      socket.close()
    }
  })
})
