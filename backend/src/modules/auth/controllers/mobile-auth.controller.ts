import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
  UsePipes,
} from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { Throttle } from '@nestjs/throttler'
import type { FastifyRequest } from 'fastify'
import {
  mobileLoginSchema,
  mobileLogoutSchema,
  mobileRefreshSchema,
  type MobileLoginInput,
  type MobileLogoutInput,
  type MobileRefreshInput,
} from '@app/zod-schemas/auth'
import { Public } from '../../../common/decorators/public.decorator.js'
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js'
import { AuthService } from '../auth.service.js'
import { GoogleAuthService } from '../services/google.service.js'
import { MobileClientGuard } from '../guards/mobile-client.guard.js'
import { extractLoginContext } from '../utils/cookies.js'
import type { AuthResultUser } from '../auth.types.js'

interface MobileTokenResponse {
  user: AuthResultUser
  accessToken: string
  refreshToken: string
  expiresIn: number
}

@ApiTags('auth-mobile')
@UseGuards(MobileClientGuard)
@Controller('auth/mobile')
export class MobileAuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly google: GoogleAuthService,
  ) {}

  @Public()
  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ZodValidationPipe(mobileLoginSchema))
  async login(
    @Body() body: MobileLoginInput,
    @Req() req: FastifyRequest,
  ): Promise<MobileTokenResponse> {
    const context = extractLoginContext(req)
    if ('googleIdToken' in body) {
      const result = await this.google.loginWithIdToken(body.googleIdToken, context)
      return this.shape(result.bundle)
    }
    const bundle = await this.auth.login({
      email: body.email,
      password: body.password,
      context,
    })
    return this.shape(bundle)
  }

  @Public()
  @Throttle({ auth: { limit: 30, ttl: 60_000 } })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ZodValidationPipe(mobileRefreshSchema))
  async refresh(@Body() body: MobileRefreshInput): Promise<MobileTokenResponse> {
    const bundle = await this.auth.refresh(body.refreshToken)
    return this.shape(bundle)
  }

  @Public()
  @Throttle({ auth: { limit: 30, ttl: 60_000 } })
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(new ZodValidationPipe(mobileLogoutSchema))
  async logout(@Body() body: MobileLogoutInput): Promise<void> {
    // The refresh token alone identifies the session to revoke. We don't
    // require an access token here because mobile clients may have already
    // discarded it.
    await this.auth.logoutByRefreshToken(body.refreshToken)
  }

  private shape(bundle: { user: import('../repositories/user.repository.js').UserWithProfile; tokens: { accessToken: string; refreshToken: string; expiresIn: number } }): MobileTokenResponse {
    return {
      user: this.auth.serializeUser(bundle.user),
      accessToken: bundle.tokens.accessToken,
      refreshToken: bundle.tokens.refreshToken,
      expiresIn: bundle.tokens.expiresIn,
    }
  }
}
