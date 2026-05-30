import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin, type RegisteredUser } from '../helpers/auth.helpers.js'
import { EmailService } from '../../src/modules/notifications/email/email.service.js'
import { WelcomeEmail } from '../../src/modules/notifications/email/templates/welcome.js'
import { render } from '@react-email/render'

describe('email notifications', () => {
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

  it('renders and enqueues a welcome email', async () => {
    const email = app.get(EmailService)
    const jobId = await email.send('welcome', {
      userId: user.userId,
      to: user.email,
      locale: 'en',
      props: { name: 'Test User', url: 'http://localhost:3000/dashboard' },
    })
    expect(jobId).toBeTruthy()

    const html = await render(
      WelcomeEmail({ locale: 'en', name: 'Test User', url: 'http://localhost:3000/dashboard' }),
    )
    expect(html).toContain('Welcome, Test User')
  })
})
