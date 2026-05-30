import { Body, Controller, Headers, HttpCode, HttpStatus, Ip, Post } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { Throttle } from '@nestjs/throttler'
import { contactMessageSchema, type ContactMessageInput } from '@app/zod-schemas/contact'
import { Public } from '../../common/decorators/public.decorator.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import { ContactService } from './contact.service.js'

@ApiTags('contact')
@Controller('contact')
export class ContactController {
  constructor(private readonly contact: ContactService) {}

  /**
   * Public marketing contact form. Rate-limited tighter than the default bucket
   * (5/min/IP) and gated by a Cloudflare Turnstile token carried in the
   * `cf-turnstile-token` header.
   */
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async submit(
    @Body(new ZodValidationPipe(contactMessageSchema)) body: ContactMessageInput,
    @Headers('cf-turnstile-token') token: string | undefined,
    @Ip() ip: string,
  ): Promise<{ id: number }> {
    return this.contact.submit(body, token, ip)
  }
}
