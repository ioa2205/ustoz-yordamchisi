import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin, type RegisteredUser } from '../helpers/auth.helpers.js'
import { EskizClient } from '../../src/modules/notifications/sms/eskiz.client.js'
import { SmsService } from '../../src/modules/notifications/sms/sms.service.js'

describe('sms notifications', () => {
  let app: NestFastifyApplication
  let user: RegisteredUser
  const sendSms = vi.fn()

  beforeAll(async () => {
    app = await createTestApp({
      configure: (builder) =>
        builder.overrideProvider(EskizClient).useValue({
          sendSms,
        }),
    })
    await purgeAuthState(app)
    user = await registerAndLogin(app)
  })

  afterAll(async () => {
    await purgeAuthState(app)
    await app.close()
  })

  it('renders locale-specific SMS text and sends to Eskiz format', async () => {
    const sms = app.get(SmsService)
    await sms.deliver({
      requestId: 'sms-test',
      userId: user.userId,
      to: '+998901234567',
      template: 'password-reset',
      locale: 'uz',
      props: { url: 'https://example.test/reset' },
    })
    expect(sendSms).toHaveBeenCalledWith({
      to: '+998901234567',
      body: 'Ustoz Yordamchisi parolini tiklash: https://example.test/reset',
    })
  })
})
