import { Injectable } from '@nestjs/common'
import { PassportStrategy } from '@nestjs/passport'
import { ExtractJwt, Strategy } from 'passport-jwt'
import { BusinessException } from '../../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../../common/errors/error-codes.js'
import type { AuthUser } from '../../../common/types/auth.types.js'
import { EnvService } from '../../../config/env.service.js'
import { PrismaService } from '../../../prisma/prisma.service.js'
import { SessionService } from '../services/session.service.js'
import type { AccessTokenClaims } from '../auth.types.js'

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    private readonly env: EnvService,
    private readonly sessions: SessionService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        (req) => {
          const cookies = (req as { cookies?: Record<string, string> }).cookies
          return cookies?.['ta_access'] ?? null
        },
      ]),
      ignoreExpiration: false,
      secretOrKeyProvider: (_req, rawToken, done) => {
        try {
          done(null, env.jwtAccessSecretForToken(rawToken))
        } catch (err) {
          done(err as Error)
        }
      },
      issuer: env.get('JWT_ISSUER'),
      audience: env.get('JWT_AUDIENCE'),
    })
  }

  async validate(payload: AccessTokenClaims): Promise<AuthUser> {
    const session = await this.sessions.get(payload.sid)
    if (!session) {
      throw new BusinessException({
        status: 401,
        code: ErrorCodes.UNAUTHORIZED,
        message: 'Session not found or revoked',
      })
    }
    if (session.userId !== payload.sub) {
      throw new BusinessException({
        status: 401,
        code: ErrorCodes.UNAUTHORIZED,
        message: 'Session/user mismatch',
      })
    }

    if (payload.impersonator && payload.impSessionId) {
      const imp = await this.prisma.impersonationSession.findUnique({
        where: { id: payload.impSessionId },
      })
      if (!imp || imp.endedAt !== null || imp.expiresAt.getTime() <= Date.now()) {
        throw new BusinessException({
          status: 401,
          code: ErrorCodes.IMPERSONATION_EXPIRED,
          message: 'Impersonation session expired',
        })
      }
    }

    // Sliding TTL: every authenticated request refreshes the session window.
    await this.sessions.touch(payload.sid).catch(() => undefined)

    const user: AuthUser = {
      userId: payload.sub,
      email: payload.email,
      role: payload.role,
      sessionId: payload.sid,
      schoolId: payload.schoolId,
      regionId: payload.regionId,
    }
    if (payload.impersonator) user.impersonator = payload.impersonator
    if (payload.impSessionId) user.impersonationSessionId = payload.impSessionId
    return user
  }
}
