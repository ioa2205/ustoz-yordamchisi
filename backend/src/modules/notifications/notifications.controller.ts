import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common'
import { Public } from '../../common/decorators/public.decorator.js'
import { NotificationPreferencesService } from './preferences.service.js'

@Controller('webhooks/resend')
export class ResendWebhookController {
  constructor(private readonly prefs: NotificationPreferencesService) {}

  @Public()
  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  async handle(@Body() body: { type?: string; data?: { to?: string[]; email?: string } }) {
    if (body.type === 'email.bounced' || body.type === 'email.complained') {
      const email = body.data?.email ?? body.data?.to?.[0]
      if (email) await this.prefs.markEmailBounced(email)
    }
    return { ok: true }
  }
}
