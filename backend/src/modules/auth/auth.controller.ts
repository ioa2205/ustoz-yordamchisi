import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { Throttle } from '@nestjs/throttler'
import type { FastifyReply, FastifyRequest } from 'fastify'
import {
  emailVerifySchema,
  loginSchema,
  passwordChangeSchema,
  passwordResetRequestSchema,
  passwordResetSchema,
  googleTokenSchema,
  phoneCompleteSchema,
  phoneSendCodeSchema,
  phoneStartSchema,
  phoneVerifySchema,
  registerSchema,
  type EmailVerifyInput,
  type GoogleTokenInput,
  type LoginInput,
  type PasswordChangeInput,
  type PasswordResetInput,
  type PasswordResetRequestInput,
  type PhoneCompleteInput,
  type PhoneSendCodeInput,
  type PhoneStartInput,
  type PhoneVerifyInput,
  type RegisterInput,
} from '@app/zod-schemas/auth'
import { appUrl } from '../../common/app-url.js'
import { Public } from '../../common/decorators/public.decorator.js'
import { CurrentUser } from '../../common/decorators/current-user.decorator.js'
import { DenyDuringImpersonation } from '../../common/decorators/deny-during-impersonation.decorator.js'
import { DenyDuringImpersonationGuard } from '../../common/guards/deny-during-impersonation.guard.js'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import { EnvService } from '../../config/env.service.js'
import type { AuthUser } from '../../common/types/auth.types.js'
import { AuthService } from './auth.service.js'
import { GoogleAuthService } from './services/google.service.js'
import { PhoneVerificationService } from './services/phone-verification.service.js'
import {
  clearAuthCookies,
  extractLoginContext,
  issueCsrfCookie,
  readRefreshCookie,
  setAuthCookies,
} from './utils/cookies.js'
import type { AuthResultUser } from './auth.types.js'

interface LoginResponse {
  user: AuthResultUser
  accessToken: string
  refreshToken: string
  expiresIn: number
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly google: GoogleAuthService,
    private readonly phone: PhoneVerificationService,
    private readonly env: EnvService,
  ) {}

  // ─── Registration / Login ────────────────────────────────────────────

  @Public()
  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body(new ZodValidationPipe(registerSchema)) body: RegisterInput,
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<LoginResponse> {
    const bundle = await this.auth.register({
      email: body.email,
      password: body.password,
      fullName: body.fullName,
      context: extractLoginContext(req),
    })
    setAuthCookies(reply, this.env, bundle.tokens, this.refreshTtlSeconds)
    return {
      user: this.auth.serializeUser(bundle.user),
      accessToken: bundle.tokens.accessToken,
      refreshToken: bundle.tokens.refreshToken,
      expiresIn: bundle.tokens.expiresIn,
    }
  }

  @Public()
  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginInput,
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<LoginResponse> {
    const bundle = await this.auth.login({
      email: body.email,
      password: body.password,
      context: extractLoginContext(req),
    })
    setAuthCookies(reply, this.env, bundle.tokens, this.refreshTtlSeconds)
    return {
      user: this.auth.serializeUser(bundle.user),
      accessToken: bundle.tokens.accessToken,
      refreshToken: bundle.tokens.refreshToken,
      expiresIn: bundle.tokens.expiresIn,
    }
  }

  // ─── Refresh ─────────────────────────────────────────────────────────
  // Public + cookie + CSRF (enforced by middleware mounted in AuthModule).
  @Public()
  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<LoginResponse> {
    const raw = readRefreshCookie(req)
    if (!raw) {
      throw new BusinessException({
        status: 401,
        code: ErrorCodes.REFRESH_TOKEN_INVALID,
        message: 'Missing refresh token',
      })
    }
    const bundle = await this.auth.refresh(raw)
    setAuthCookies(reply, this.env, bundle.tokens, this.refreshTtlSeconds)
    return {
      user: this.auth.serializeUser(bundle.user),
      accessToken: bundle.tokens.accessToken,
      refreshToken: bundle.tokens.refreshToken,
      expiresIn: bundle.tokens.expiresIn,
    }
  }

  // ─── Logout ──────────────────────────────────────────────────────────

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @CurrentUser() user: AuthUser,
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<void> {
    const refresh = readRefreshCookie(req)
    await this.auth.logout(user.sessionId, refresh)
    clearAuthCookies(reply, this.env)
  }

  @Get('csrf')
  @Header('Cache-Control', 'no-store')
  @HttpCode(HttpStatus.NO_CONTENT)
  issueCsrf(@Res({ passthrough: true }) reply: FastifyReply): void {
    issueCsrfCookie(reply, this.env)
  }

  @Post('logout/all')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logoutAll(
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<void> {
    await this.auth.logoutAll(user.userId)
    clearAuthCookies(reply, this.env)
  }

  // ─── /me ────────────────────────────────────────────────────────────

  @Get('me')
  async me(@CurrentUser() user: AuthUser): Promise<{ user: AuthResultUser }> {
    const loaded = await this.auth.getUserById(user.userId)
    if (!loaded) {
      throw new BusinessException({
        status: 401,
        code: ErrorCodes.UNAUTHORIZED,
        message: 'User not found',
      })
    }
    return { user: this.auth.serializeUser(loaded) }
  }

  // ─── Password reset & email verification ────────────────────────────

  @Public()
  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  @Post('password/forgot')
  @HttpCode(HttpStatus.ACCEPTED)
  async passwordForgot(
    @Body(new ZodValidationPipe(passwordResetRequestSchema)) body: PasswordResetRequestInput,
  ): Promise<{ status: 'queued' }> {
    return this.auth.requestPasswordReset(body.email)
  }

  @Public()
  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  @Post('password/reset')
  @HttpCode(HttpStatus.OK)
  async passwordReset(
    @Body(new ZodValidationPipe(passwordResetSchema)) body: PasswordResetInput,
  ): Promise<{ status: 'ok' }> {
    return this.auth.resetPassword(body.token, body.password)
  }

  @Public()
  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  @Post('email/verify')
  @HttpCode(HttpStatus.OK)
  async emailVerify(
    @Body(new ZodValidationPipe(emailVerifySchema)) body: EmailVerifyInput,
  ): Promise<{ status: 'ok' }> {
    return this.auth.verifyEmail(body.token)
  }

  @DenyDuringImpersonation()
  @UseGuards(DenyDuringImpersonationGuard)
  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  @Post('password/change')
  @HttpCode(HttpStatus.NO_CONTENT)
  async passwordChange(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(passwordChangeSchema)) body: PasswordChangeInput,
  ): Promise<void> {
    await this.auth.changePassword(user.userId, body.currentPassword, body.newPassword)
  }

  // ─── Phone verification ──────────────────────────────────────────────

  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  @Post('phone/send-code')
  @HttpCode(HttpStatus.ACCEPTED)
  async phoneSendCode(
    @Body(new ZodValidationPipe(phoneSendCodeSchema)) body: PhoneSendCodeInput,
  ): Promise<{ status: 'sent' }> {
    await this.phone.sendCode(body.phoneE164)
    return { status: 'sent' }
  }

  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  @Post('phone/verify')
  @HttpCode(HttpStatus.NO_CONTENT)
  async phoneVerify(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(phoneVerifySchema)) body: PhoneVerifyInput,
  ): Promise<void> {
    await this.phone.verifyAndLink(user.userId, body.phoneE164, body.code)
  }

  // ─── Passwordless phone (OTP) sign-up / sign-in ──────────────────────
  // Public counterparts to the authenticated linking endpoints above: `start`
  // sends a code to any phone; `complete` exchanges the code for a session,
  // registering a new account when a name is supplied.

  @Public()
  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  @Post('phone/start')
  @HttpCode(HttpStatus.ACCEPTED)
  async phoneStart(
    @Body(new ZodValidationPipe(phoneStartSchema)) body: PhoneStartInput,
  ): Promise<{ status: 'sent' }> {
    await this.phone.sendCode(body.phoneE164)
    return { status: 'sent' }
  }

  @Public()
  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  @Post('phone/complete')
  @HttpCode(HttpStatus.OK)
  async phoneComplete(
    @Body(new ZodValidationPipe(phoneCompleteSchema)) body: PhoneCompleteInput,
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<LoginResponse> {
    const bundle = await this.auth.phoneAuth({
      phoneE164: body.phoneE164,
      code: body.code,
      ...(body.fullName ? { fullName: body.fullName } : {}),
      context: extractLoginContext(req),
    })
    setAuthCookies(reply, this.env, bundle.tokens, this.refreshTtlSeconds)
    return {
      user: this.auth.serializeUser(bundle.user),
      accessToken: bundle.tokens.accessToken,
      refreshToken: bundle.tokens.refreshToken,
      expiresIn: bundle.tokens.expiresIn,
    }
  }

  // ─── Google OAuth (web flow) ─────────────────────────────────────────

  @Public()
  @Get('google/url')
  async googleUrl(): Promise<{ authUrl: string; state: string }> {
    return this.google.getAuthUrl()
  }

  // Web Google sign-in exchange. Auth.js owns the Google OAuth flow on the
  // Next.js side and posts the Google ID token here for a backend session.
  @Public()
  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  @Post('google/token')
  @HttpCode(HttpStatus.OK)
  async googleToken(
    @Body(new ZodValidationPipe(googleTokenSchema)) body: GoogleTokenInput,
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<LoginResponse> {
    const result = await this.google.loginWithIdToken(
      body.idToken,
      extractLoginContext(req),
    )
    setAuthCookies(reply, this.env, result.bundle.tokens, this.refreshTtlSeconds)
    return {
      user: this.auth.serializeUser(result.bundle.user),
      accessToken: result.bundle.tokens.accessToken,
      refreshToken: result.bundle.tokens.refreshToken,
      expiresIn: result.bundle.tokens.expiresIn,
    }
  }

  @Public()
  @Get('google/callback')
  async googleCallback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') error: string | undefined,
    @Req() req: FastifyRequest,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const target = appUrl(this.env.get('FRONTEND_PUBLIC_URL'), '/auth/callback')
    if (error) {
      void reply.redirect(`${target}?status=error&code=${encodeURIComponent(error)}`, 302)
      return
    }
    if (!code || !state) {
      void reply.redirect(`${target}?status=error&code=MISSING_PARAMS`, 302)
      return
    }
    try {
      const result = await this.google.handleCallback({
        code,
        state,
        context: extractLoginContext(req),
      })
      setAuthCookies(reply, this.env, result.bundle.tokens, this.refreshTtlSeconds)
      const status = result.isNewUser ? 'ok&new=1' : 'ok'
      void reply.redirect(`${target}?status=${status}`, 302)
    } catch (err) {
      const code = err instanceof BusinessException ? err.code : 'UNKNOWN'
      void reply.redirect(`${target}?status=error&code=${encodeURIComponent(code)}`, 302)
    }
  }

  // ─── Socket-token ────────────────────────────────────────────────────

  @Post('socket-token')
  @HttpCode(HttpStatus.OK)
  async socketToken(
    @CurrentUser() user: AuthUser,
  ): Promise<{ token: string; expiresAt: string }> {
    const token = await this.auth.signSocketToken({
      userId: user.userId,
      role: user.role,
      sessionId: user.sessionId,
    })
    return { token, expiresAt: new Date(Date.now() + 60_000).toISOString() }
  }

  private get refreshTtlSeconds(): number {
    return this.env.get('JWT_REFRESH_TTL_DAYS') * 24 * 60 * 60
  }
}
