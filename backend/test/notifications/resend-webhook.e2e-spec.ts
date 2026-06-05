import { createHmac } from 'node:crypto'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import supertest from 'supertest'
import { PrismaService } from '../../src/prisma/prisma.service.js'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'

const SECRET_BYTES = Buffer.from('phase-21-resend-webhook-test-key!!')
const WEBHOOK_SECRET = `whsec_${SECRET_BYTES.toString('base64')}`
process.env.RESEND_WEBHOOK_SECRET = WEBHOOK_SECRET

describe('Resend webhook signature verification (e2e)', () => {
  let app: NestFastifyApplication
  let prisma: PrismaService
  let email: string

  beforeAll(async () => {
    app = await createTestApp()
    prisma = app.get(PrismaService)
  })

  beforeEach(async () => {
    await purgeAuthState(app)
    email = (await registerAndLogin(app)).email
  })

  afterAll(async () => {
    await purgeAuthState(app)
    await app.close()
  })

  it('rejects an unsigned webhook before processing', async () => {
    await supertest(app.getHttpServer())
      .post('/api/v1/webhooks/resend')
      .send({ type: 'email.bounced', data: { to: [email] } })
      .expect(401)

    const prefs = await prisma.userPreferences.findFirst({
      where: { user: { email } },
    })
    expect(prefs?.emailNotifications).not.toMatchObject({ bounced: true })
  })

  it('accepts a valid Svix signature and records the bounce', async () => {
    const payload = JSON.stringify({ type: 'email.bounced', data: { to: [email] } })
    const id = 'msg_phase21_webhook'
    const timestamp = String(Math.floor(Date.now() / 1000))
    const signature = createHmac('sha256', SECRET_BYTES)
      .update(`${id}.${timestamp}.${payload}`)
      .digest('base64')

    await supertest(app.getHttpServer())
      .post('/api/v1/webhooks/resend')
      .set('content-type', 'application/json')
      .set('svix-id', id)
      .set('svix-timestamp', timestamp)
      .set('svix-signature', `v1,${signature}`)
      .send(payload)
      .expect(202)

    const prefs = await prisma.userPreferences.findFirstOrThrow({
      where: { user: { email } },
    })
    expect(prefs.emailNotifications).toMatchObject({ bounced: true })
  })
})
