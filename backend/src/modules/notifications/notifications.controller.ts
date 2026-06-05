import { Controller, Headers, HttpCode, HttpStatus, Post, RawBody } from '@nestjs/common'
import { Resend } from 'resend'
import { z } from 'zod'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import { Public } from '../../common/decorators/public.decorator.js'
import { EnvService } from '../../config/env.service.js'
import { NotificationPreferencesService } from './preferences.service.js'

const resendWebhookSchema = z
  .object({
    type: z.string(),
    data: z
      .object({
        to: z.array(z.string()).optional(),
        email: z.string().optional(),
      })
      .passthrough(),
  })
  .passthrough()

@Controller('webhooks/resend')
export class ResendWebhookController {
  constructor(
    private readonly prefs: NotificationPreferencesService,
    private readonly env: EnvService,
  ) {}

  @Public()
  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  async handle(
    @RawBody() rawBody: Buffer | undefined,
    @Headers('svix-id') id: string | undefined,
    @Headers('svix-timestamp') timestamp: string | undefined,
    @Headers('svix-signature') signature: string | undefined,
  ) {
    const body = this.verify(rawBody, id, timestamp, signature)
    if (body.type === 'email.bounced' || body.type === 'email.complained') {
      const email = body.data?.email ?? body.data?.to?.[0]
      if (email) await this.prefs.markEmailBounced(email)
    }
    return { ok: true }
  }

  private verify(
    rawBody: Buffer | undefined,
    id: string | undefined,
    timestamp: string | undefined,
    signature: string | undefined,
  ): z.infer<typeof resendWebhookSchema> {
    const secret = this.env.get('RESEND_WEBHOOK_SECRET')
    if (!secret) {
      throw new BusinessException({
        status: 503,
        code: ErrorCodes.SERVICE_UNAVAILABLE,
        message: 'Resend webhook verification is not configured',
      })
    }
    if (!rawBody || !id || !timestamp || !signature) {
      throw new BusinessException({
        status: 401,
        code: ErrorCodes.UNAUTHORIZED,
        message: 'Missing Resend webhook signature',
      })
    }
    try {
      // The SDK constructor requires an API key even though local signature
      // verification only consumes the webhook secret.
      const verified = new Resend('re_webhook_verification').webhooks.verify({
        payload: rawBody.toString('utf8'),
        headers: { id, timestamp, signature },
        webhookSecret: secret,
      })
      return resendWebhookSchema.parse(verified)
    } catch {
      throw new BusinessException({
        status: 401,
        code: ErrorCodes.UNAUTHORIZED,
        message: 'Invalid Resend webhook signature',
      })
    }
  }
}
