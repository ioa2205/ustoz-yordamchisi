import { Injectable, Logger } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { AuthProvider, Prisma, Role, UserStatus } from '@prisma/client'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import { EnvService } from '../../config/env.service.js'
import { UserRepository, type UserWithProfile } from './repositories/user.repository.js'
import { PasswordHasher } from './utils/password.js'
import { SessionService } from './services/session.service.js'
import { RefreshTokenService } from './services/refresh-token.service.js'
import { PhoneVerificationService } from './services/phone-verification.service.js'
import type { AccessTokenClaims, AuthResultUser, TokenPair } from './auth.types.js'

export interface LoginContext {
  userAgent?: string | null
  ipAddress?: string | null
}

export interface AuthBundle {
  user: UserWithProfile
  tokens: TokenPair
  sessionId: string
  refreshTokenRaw: string
}

/**
 * AuthService is the single orchestrator for password/oauth login, registration,
 * refresh rotation, and logout. Controllers MUST NOT touch repositories or
 * Redis directly — funnel everything through this service so behavior stays
 * consistent across the web cookie flow and the mobile body flow.
 */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name)

  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly sessions: SessionService,
    private readonly refreshTokens: RefreshTokenService,
    private readonly jwt: JwtService,
    private readonly env: EnvService,
    private readonly phone: PhoneVerificationService,
  ) {}

  /** Public: minted-token TTL in seconds (the `expiresIn` returned to clients). */
  get accessTtlSeconds(): number {
    return this.env.get('JWT_ACCESS_TTL_SECONDS')
  }

  async register(input: {
    email: string
    password: string
    fullName: string
    context?: LoginContext
  }): Promise<AuthBundle> {
    const existing = await this.users.findByEmail(input.email)
    if (existing) {
      throw new BusinessException({
        status: 409,
        code: ErrorCodes.EMAIL_CONFLICT,
        message: 'An account with this email already exists',
      })
    }
    const passwordHash = await this.hasher.hash(input.password)
    let user: UserWithProfile
    try {
      user = await this.users.createWithProfile({
        email: input.email,
        passwordHash,
        authProvider: AuthProvider.EMAIL,
        fullName: input.fullName,
      })
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new BusinessException({
          status: 409,
          code: ErrorCodes.EMAIL_CONFLICT,
          message: 'An account with this email already exists',
        })
      }
      throw err
    }

    return this.issueTokenBundle(user, input.context ?? {})
  }

  async validateUserCredentials(email: string, password: string): Promise<UserWithProfile> {
    const user = await this.users.findByEmail(email)
    if (!user || !user.passwordHash) {
      // Constant-ish work to mask account presence; argon2.verify on a dummy
      // hash isn't free but bounding it is.
      await this.hasher.verify(
        '$argon2id$v=19$m=65536,t=3,p=4$dummysaltdummysaltdummy$dummydigestdummydigestdummy',
        password,
      )
      throw new BusinessException({
        status: 401,
        code: ErrorCodes.INVALID_CREDENTIALS,
        message: 'Invalid email or password',
      })
    }
    const ok = await this.hasher.verify(user.passwordHash, password)
    if (!ok) {
      throw new BusinessException({
        status: 401,
        code: ErrorCodes.INVALID_CREDENTIALS,
        message: 'Invalid email or password',
      })
    }
    this.assertCanLogin(user)
    if (this.hasher.isLegacyBcryptHash(user.passwordHash)) {
      const upgradedHash = await this.hasher.hash(password)
      await this.users.setPasswordHash(user.id, upgradedHash)
      this.logger.log(`bcrypt -> argon2 re-hash for userId=${user.id}`)
    }
    return user
  }

  async login(input: {
    email: string
    password: string
    context?: LoginContext
  }): Promise<AuthBundle> {
    const user = await this.validateUserCredentials(input.email, input.password)
    return this.issueTokenBundle(user, input.context ?? {})
  }

  /**
   * Passwordless phone sign-in / sign-up. Verifies (and burns) the SMS code,
   * then logs the user in if the phone already has an account, or registers a
   * new passwordless account when a `fullName` is supplied. Without a name for
   * an unknown phone we signal PHONE_REGISTRATION_REQUIRED so the client can
   * collect one and retry.
   */
  async phoneAuth(input: {
    phoneE164: string
    code: string
    fullName?: string
    context?: LoginContext
  }): Promise<AuthBundle & { isNewUser: boolean }> {
    await this.phone.consumeCode(input.phoneE164, input.code)

    const existing = await this.users.findByPhone(input.phoneE164)
    if (existing) {
      const bundle = await this.issueTokenBundle(existing, input.context ?? {})
      return { ...bundle, isNewUser: false }
    }

    if (!input.fullName) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.PHONE_REGISTRATION_REQUIRED,
        message: 'No account for this phone yet',
      })
    }

    let user: UserWithProfile
    try {
      user = await this.users.createPhoneUser({
        phoneE164: input.phoneE164,
        fullName: input.fullName,
      })
    } catch (err) {
      // Race: the phone got registered between the lookup and the insert.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        const raced = await this.users.findByPhone(input.phoneE164)
        if (raced) {
          const bundle = await this.issueTokenBundle(raced, input.context ?? {})
          return { ...bundle, isNewUser: false }
        }
        throw new BusinessException({
          status: 409,
          code: ErrorCodes.PHONE_CONFLICT,
          message: 'This phone is already registered',
        })
      }
      throw err
    }

    const bundle = await this.issueTokenBundle(user, input.context ?? {})
    return { ...bundle, isNewUser: true }
  }

  async refresh(presentedRaw: string): Promise<AuthBundle> {
    const issued = await this.refreshTokens.rotate(presentedRaw)
    const user = await this.users.findById(issued.userId)
    if (!user) {
      throw new BusinessException({
        status: 401,
        code: ErrorCodes.UNAUTHORIZED,
        message: 'User not found',
      })
    }
    this.assertCanLogin(user)

    const accessToken = await this.signAccessToken({
      sub: user.id,
      role: user.role,
      sid: issued.sessionId,
      email: user.email,
      schoolId: user.schoolId ?? undefined,
      regionId: user.regionId ?? undefined,
    })
    return {
      user,
      tokens: {
        accessToken,
        refreshToken: issued.raw,
        expiresIn: this.accessTtlSeconds,
      },
      sessionId: issued.sessionId,
      refreshTokenRaw: issued.raw,
    }
  }

  async logout(sessionId: string, refreshTokenRaw?: string): Promise<void> {
    await this.sessions.revoke(sessionId)
    if (refreshTokenRaw) await this.refreshTokens.revoke(refreshTokenRaw)
  }

  /** Mobile logout path: caller has only the refresh token. */
  async logoutByRefreshToken(refreshTokenRaw: string): Promise<void> {
    await this.refreshTokens.revoke(refreshTokenRaw)
  }

  async logoutAll(userId: string): Promise<void> {
    await Promise.all([
      this.sessions.revokeAllForUser(userId),
      this.refreshTokens.revokeAllForUser(userId),
    ])
  }

  /** Issue a session-bound token pair for any already-loaded user. */
  async issueTokenBundle(user: UserWithProfile, context: LoginContext): Promise<AuthBundle> {
    this.assertCanLogin(user)
    const session = await this.sessions.create({
      userId: user.id,
      userAgent: context.userAgent ?? null,
      ipAddress: context.ipAddress ?? null,
    })
    const issued = await this.refreshTokens.issue({
      userId: user.id,
      sessionId: session.id,
    })
    const accessToken = await this.signAccessToken({
      sub: user.id,
      role: user.role,
      sid: session.id,
      email: user.email,
      schoolId: user.schoolId ?? undefined,
      regionId: user.regionId ?? undefined,
    })
    await this.users.updateLastLogin(user.id)
    return {
      user,
      tokens: {
        accessToken,
        refreshToken: issued.raw,
        expiresIn: this.accessTtlSeconds,
      },
      sessionId: session.id,
      refreshTokenRaw: issued.raw,
    }
  }

  async getUserById(userId: string): Promise<UserWithProfile | null> {
    return this.users.findById(userId)
  }

  /**
   * Phase 11b admin: change a user's role and/or status. The admin module
   * funnels User-table writes through here rather than touching Prisma directly.
   */
  async adminUpdateAccount(
    userId: string,
    data: { role?: Role; status?: UserStatus },
  ): Promise<UserWithProfile> {
    return this.users.adminUpdate(userId, data)
  }

  /** Returns the user shape the frontend's `/me` consumes. */
  serializeUser(user: UserWithProfile): AuthResultUser {
    return {
      id: user.id,
      email: user.email,
      emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
      phoneE164: user.phoneE164 ?? null,
      phoneVerifiedAt: user.phoneVerifiedAt?.toISOString() ?? null,
      role: user.role,
      status: user.status,
      authProvider: user.authProvider,
      fullName: user.profile?.fullName ?? '',
      avatarUrl: user.profile?.avatarUrl ?? null,
      createdAt: user.createdAt.toISOString(),
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    }
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const user = await this.users.findById(userId)
    if (!user || !user.passwordHash) {
      throw new BusinessException({
        status: 400,
        code: ErrorCodes.BUSINESS_RULE_VIOLATION,
        message: 'Cannot change password for an OAuth-only account',
      })
    }
    const ok = await this.hasher.verify(user.passwordHash, currentPassword)
    if (!ok) {
      throw new BusinessException({
        status: 401,
        code: ErrorCodes.INVALID_CREDENTIALS,
        message: 'Current password is incorrect',
      })
    }
    const newHash = await this.hasher.hash(newPassword)
    await this.users.setPasswordHash(userId, newHash)
    // Revoke all other sessions on a password change — caller may re-issue.
    await this.logoutAll(userId)
  }

  /** Phase 11b uses this to mint an admin-impersonating access token. */
  async issueImpersonationToken(input: {
    adminId: string
    targetUserId: string
    impSessionId: string
    ttlSeconds: number
  }): Promise<{ accessToken: string; expiresIn: number }> {
    const target = await this.users.findById(input.targetUserId)
    if (!target) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Target user not found',
      })
    }
    // Create a Redis-side session for the target so JwtStrategy's session
    // lookup succeeds.
    const session = await this.sessions.create({ userId: target.id })
    const claims: AccessTokenClaims = {
      sub: target.id,
      email: target.email,
      role: target.role,
      sid: session.id,
      schoolId: target.schoolId ?? undefined,
      regionId: target.regionId ?? undefined,
      impersonator: input.adminId,
      impSessionId: input.impSessionId,
    }
    const accessToken = await this.jwt.signAsync(claims, {
      secret: this.env.get('JWT_ACCESS_SECRET'),
      keyid: this.env.jwtAccessKeyId,
      expiresIn: input.ttlSeconds,
      issuer: this.env.get('JWT_ISSUER'),
      audience: this.env.get('JWT_AUDIENCE'),
    })
    return { accessToken, expiresIn: input.ttlSeconds }
  }

  /** 60-second one-shot token for Phase 9's Socket.IO handshake. */
  async signSocketToken(input: {
    userId: string
    role: UserWithProfile['role']
    sessionId: string
  }): Promise<string> {
    return this.jwt.signAsync(
      {
        userId: input.userId,
        role: input.role,
        sessionId: input.sessionId,
        purpose: 'socket',
      },
      {
        secret: this.env.wsTokenSecret,
        keyid: this.env.wsTokenKeyId,
        expiresIn: 60,
        issuer: this.env.get('JWT_ISSUER'),
        audience: this.env.get('JWT_AUDIENCE'),
      },
    )
  }

  private async signAccessToken(claims: AccessTokenClaims): Promise<string> {
    return this.jwt.signAsync(claims, {
      secret: this.env.get('JWT_ACCESS_SECRET'),
      keyid: this.env.jwtAccessKeyId,
      expiresIn: this.accessTtlSeconds,
      issuer: this.env.get('JWT_ISSUER'),
      audience: this.env.get('JWT_AUDIENCE'),
    })
  }

  private assertCanLogin(user: UserWithProfile): void {
    if (user.status === UserStatus.SUSPENDED) {
      throw new BusinessException({
        status: 403,
        code: ErrorCodes.ACCOUNT_SUSPENDED,
        message: 'Account is suspended',
      })
    }
    if (user.status === UserStatus.DEACTIVATED || user.deletedAt) {
      throw new BusinessException({
        status: 403,
        code: ErrorCodes.ACCOUNT_DEACTIVATED,
        message: 'Account is deactivated',
      })
    }
  }
}
