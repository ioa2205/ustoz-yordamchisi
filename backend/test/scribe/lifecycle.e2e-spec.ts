import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'
import { AiGatewayClient } from '../../src/modules/ai-gateway/ai-gateway.client.js'
import { StubAiGatewayClient } from '../jobs/stub-ai-gateway-client.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

describe('Class Scribe lifecycle (e2e)', () => {
  let app: NestFastifyApplication
  let stub: StubAiGatewayClient
  let prisma: PrismaService

  beforeAll(async () => {
    stub = new StubAiGatewayClient()
    app = await createTestApp({
      configure: (b) => b.overrideProvider(AiGatewayClient).useValue(stub),
    })
    prisma = app.get(PrismaService)
  })

  beforeEach(async () => {
    await prisma.aiUsageEvent.deleteMany({})
    await purgeAuthState(app)
    stub.reset()
  })

  afterAll(async () => {
    await app.close()
  })

  it('create -> consent -> end succeeds with no chunks', async () => {
    const user = await registerAndLogin(app)
    stub.enqueue({ kind: 'success', body: { sessionToken: 'tok_lifecycle' } })
    stub.enqueue({ kind: 'success', body: { ok: true } })

    const create = await supertest(app.getHttpServer())
      .post('/api/v1/scribe/sessions')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ consentVersion: '2026-01-15' })
    expect(create.status).toBe(201)

    const sessionId = create.body.sessionId as string
    const consent = await supertest(app.getHttpServer())
      .post(`/api/v1/scribe/sessions/${sessionId}/consents`)
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ teacherConsent: true, ipAddress: '127.0.0.1', userAgent: 'vitest' })
    expect(consent.status).toBe(201)

    const end = await supertest(app.getHttpServer())
      .post(`/api/v1/scribe/sessions/${sessionId}/end`)
      .set('Authorization', `Bearer ${user.accessToken}`)
    expect(end.status).toBe(201)
    expect(end.body.jobs).toHaveLength(2)

    const session = await prisma.classSession.findUniqueOrThrow({ where: { id: sessionId } })
    expect(session.status).toBe('COMPLETED')
    expect(session.endedAt).toBeTruthy()
  })

  it('create -> end without consent fails', async () => {
    const user = await registerAndLogin(app)
    stub.enqueue({ kind: 'success', body: { sessionToken: 'tok_no_consent' } })

    const create = await supertest(app.getHttpServer())
      .post('/api/v1/scribe/sessions')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ consentVersion: '2026-01-15' })
    expect(create.status).toBe(201)

    const end = await supertest(app.getHttpServer())
      .post(`/api/v1/scribe/sessions/${create.body.sessionId}/end`)
      .set('Authorization', `Bearer ${user.accessToken}`)
    expect(end.status).toBe(403)
  })
})
