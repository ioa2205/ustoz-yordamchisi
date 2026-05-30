import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Res,
} from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import type { FastifyReply } from 'fastify'
import { Public } from '../../common/decorators/public.decorator.js'
import { CurrentUser } from '../../common/decorators/current-user.decorator.js'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { EnvService } from '../../config/env.service.js'
import type { AuthUser } from '../../common/types/auth.types.js'
import { GoogleCalendarService, type GoogleCalendarStatus } from './google-calendar.service.js'

@ApiTags('integrations')
@Controller('integrations/google-calendar')
export class GoogleCalendarController {
  constructor(
    private readonly gcal: GoogleCalendarService,
    private readonly env: EnvService,
  ) {}

  @Get('auth-url')
  authUrl(@CurrentUser() user: AuthUser): Promise<{ authUrl: string }> {
    return this.gcal.getAuthUrl(user.userId)
  }

  @Get('status')
  status(@CurrentUser() user: AuthUser): Promise<GoogleCalendarStatus> {
    return this.gcal.getStatus(user.userId)
  }

  @Post('sync')
  @HttpCode(HttpStatus.ACCEPTED)
  sync(@CurrentUser() user: AuthUser): Promise<{ jobId: string }> {
    return this.gcal.sync(user.userId)
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  async disconnect(@CurrentUser() user: AuthUser): Promise<void> {
    await this.gcal.disconnect(user.userId)
  }

  /**
   * Google redirects the *browser* here, so there is no bearer token — the
   * flow is authenticated by the signed `state` minted in `auth-url` (which
   * carries the userId in Redis). We never render here; always 302 back to
   * the settings page with a status the UI can surface.
   */
  @Public()
  @Get('callback')
  async callback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') error: string | undefined,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const target = `${this.env.get('FRONTEND_PUBLIC_URL').replace(/\/$/, '')}/settings/integrations/google-calendar`
    if (error) {
      void reply.redirect(302, `${target}?status=error&code=${encodeURIComponent(error)}`)
      return
    }
    if (!code || !state) {
      void reply.redirect(302, `${target}?status=error&code=MISSING_PARAMS`)
      return
    }
    try {
      await this.gcal.handleCallback(code, state)
      void reply.redirect(302, `${target}?status=connected`)
    } catch (err) {
      const errorCode = err instanceof BusinessException ? err.code : 'UNKNOWN'
      void reply.redirect(302, `${target}?status=error&code=${encodeURIComponent(errorCode)}`)
    }
  }
}
