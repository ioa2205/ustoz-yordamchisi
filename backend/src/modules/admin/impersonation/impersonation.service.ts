import { Injectable, Logger } from '@nestjs/common'
import { Role } from '@prisma/client'
import { BusinessException } from '../../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../../common/errors/error-codes.js'
import { EnvService } from '../../../config/env.service.js'
import { PrismaService } from '../../../prisma/prisma.service.js'
import { RedisService } from '../../../redis/redis.service.js'
import { AuthService } from '../../auth/auth.service.js'
import { ADMIN_EVENTS_CHANNEL, type AdminEvent } from '../common/admin-events.js'
import type {
  ActiveImpersonation,
  ImpersonationEndResult,
  ImpersonationStartResult,
} from './impersonation.types.js'

/** Roles an admin is allowed to impersonate — never another staff/admin role. */
const IMPERSONATABLE_ROLES: ReadonlySet<Role> = new Set([Role.TEACHER, Role.STUDENT])

/**
 * Impersonation lifecycle. Sessions have a hard expiry (`IMPERSONATION_MAX_MINUTES`,
 * ≤ 1h by default); the token is access-only and never enters the refresh-token
 * family. Impersonation cannot stack.
 */
@Injectable()
export class ImpersonationService {
  private readonly logger = new Logger(ImpersonationService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly env: EnvService,
    private readonly redis: RedisService,
  ) {}

  async start(
    adminId: string,
    input: { targetUserId: string; reason: string },
  ): Promise<ImpersonationStartResult> {
    if (input.targetUserId === adminId) {
      throw new BusinessException({
        status: 422,
        code: ErrorCodes.IMPERSONATION_TARGET_INVALID,
        message: 'You cannot impersonate yourself',
      })
    }

    const target = await this.prisma.user.findUnique({
      where: { id: input.targetUserId },
      include: { profile: true },
    })
    if (!target || target.deletedAt) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Target user not found',
      })
    }
    if (!IMPERSONATABLE_ROLES.has(target.role)) {
      // Covers SUPERADMIN and every other staff/admin role.
      throw new BusinessException({
        status: 422,
        code: ErrorCodes.IMPERSONATION_TARGET_INVALID,
        message: 'Only TEACHER and STUDENT accounts can be impersonated',
      })
    }

    const existing = await this.prisma.impersonationSession.findFirst({
      where: { impersonatorId: adminId, endedAt: null, expiresAt: { gt: new Date() } },
    })
    if (existing) {
      throw new BusinessException({
        status: 409,
        code: ErrorCodes.IMPERSONATION_IN_PROGRESS,
        message: 'You are already impersonating a user; end that session first',
      })
    }

    const ttlSeconds = this.env.get('IMPERSONATION_MAX_MINUTES') * 60
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000)

    const session = await this.prisma.impersonationSession.create({
      data: {
        impersonatorId: adminId,
        targetUserId: target.id,
        reason: input.reason,
        expiresAt,
      },
    })

    const token = await this.auth.issueImpersonationToken({
      adminId,
      targetUserId: target.id,
      impSessionId: session.id,
      ttlSeconds,
    })

    await this.publish({
      type: 'impersonation.started',
      impersonationSessionId: session.id,
      impersonatorId: adminId,
      targetUserId: target.id,
      at: new Date().toISOString(),
    })

    return {
      accessToken: token.accessToken,
      expiresIn: token.expiresIn,
      impersonationSessionId: session.id,
      expiresAt: expiresAt.toISOString(),
      targetUser: {
        id: target.id,
        email: target.email,
        role: target.role,
        fullName: target.profile?.fullName ?? '',
      },
    }
  }

  async end(impersonationSessionId: string): Promise<ImpersonationEndResult> {
    const session = await this.prisma.impersonationSession.findUnique({
      where: { id: impersonationSessionId },
    })
    if (!session || session.endedAt) {
      throw new BusinessException({
        status: 400,
        code: ErrorCodes.IMPERSONATION_NOT_ACTIVE,
        message: 'No active impersonation session to end',
      })
    }
    const endedAt = new Date()
    await this.prisma.impersonationSession.update({
      where: { id: impersonationSessionId },
      data: { endedAt },
    })
    // The impersonation token is now rejected by JwtStrategy (it re-checks
    // `endedAt` on every request); the orphaned Redis session expires by TTL.
    await this.publish({
      type: 'impersonation.ended',
      impersonationSessionId,
      at: endedAt.toISOString(),
    })
    return { impersonationSessionId, endedAt: endedAt.toISOString() }
  }

  async listActive(): Promise<ActiveImpersonation[]> {
    const rows = await this.prisma.impersonationSession.findMany({
      where: { endedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { startedAt: 'desc' },
      include: {
        impersonator: { select: { id: true, email: true } },
        targetUser: { select: { id: true, email: true } },
      },
    })
    return rows.map((r) => ({
      id: r.id,
      reason: r.reason,
      startedAt: r.startedAt.toISOString(),
      expiresAt: r.expiresAt.toISOString(),
      impersonator: { id: r.impersonator.id, email: r.impersonator.email },
      targetUser: { id: r.targetUser.id, email: r.targetUser.email },
    }))
  }

  private async publish(event: AdminEvent): Promise<void> {
    try {
      await this.redis.client.publish(ADMIN_EVENTS_CHANNEL, JSON.stringify(event))
    } catch (err) {
      this.logger.warn(
        { err: err instanceof Error ? err.message : String(err) },
        'failed to publish admin event',
      )
    }
  }
}
