import { Injectable, Logger } from '@nestjs/common'
import { createHash, randomBytes } from 'node:crypto'
import { DSRKind, DSRStatus, Prisma, UserStatus } from '@prisma/client'
import { appUrl } from '../../../common/app-url.js'
import { BusinessException } from '../../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../../common/errors/error-codes.js'
import { PermissionService } from '../../../common/rbac/permission.service.js'
import type { AuthUser } from '../../../common/types/auth.types.js'
import { EnvService } from '../../../config/env.service.js'
import { PrismaService } from '../../../prisma/prisma.service.js'
import { RedisService } from '../../../redis/redis.service.js'
import { AuthService } from '../../auth/auth.service.js'
import { SessionService } from '../../auth/services/session.service.js'
import { EmailProducer } from '../../jobs/producers/email.producer.js'
import { AdminJobsProducer } from '../../jobs/producers/admin-jobs.producer.js'
import type { AdminJobActor } from '../../jobs/queues.js'
import { decodeCursor, encodeCursor } from '../common/cursor.js'
import type {
  AdminBulkResult,
  AdminSessionInfo,
  AdminUserDetail,
  AdminUserListItem,
  AdminUserListResult,
  AdminUserTimelineEntry,
  AdminUserTimelineResult,
} from './users.types.js'
import type {
  BulkUserActionInput,
  TimelineQuery,
  UpdateUserInput,
  UserListQuery,
} from './users.schemas.js'

/** Above this many ids a bulk action is queued; at/under it runs inline. */
export const BULK_INLINE_THRESHOLD = 50

type LifecycleAction = 'suspend' | 'unsuspend' | 'force_logout'

/** Status changes allowed via the admin PATCH endpoint. */
const ALLOWED_TRANSITIONS: Record<UserStatus, UserStatus[]> = {
  [UserStatus.ACTIVE]: [UserStatus.ACTIVE, UserStatus.SUSPENDED, UserStatus.DEACTIVATED],
  [UserStatus.SUSPENDED]: [UserStatus.SUSPENDED, UserStatus.ACTIVE, UserStatus.DEACTIVATED],
  [UserStatus.PENDING_VERIFICATION]: [
    UserStatus.PENDING_VERIFICATION,
    UserStatus.ACTIVE,
    UserStatus.SUSPENDED,
    UserStatus.DEACTIVATED,
  ],
  [UserStatus.DEACTIVATED]: [UserStatus.DEACTIVATED, UserStatus.ACTIVE],
}

type UserWithProfile = Prisma.UserGetPayload<{ include: { profile: true } }>

/**
 * Orchestrates admin user-lifecycle operations. All User-table writes funnel
 * through `AuthService`; admin-owned tables (`DataSubjectRequest`) are written
 * directly. Reads use Prisma directly (no soft-delete extension is applied, so
 * admin sees suspended and soft-deleted users).
 */
@Injectable()
export class AdminUsersService {
  private readonly logger = new Logger(AdminUsersService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly permissions: PermissionService,
    private readonly email: EmailProducer,
    private readonly adminJobs: AdminJobsProducer,
    private readonly redis: RedisService,
    private readonly env: EnvService,
  ) {}

  // ─── Reads ────────────────────────────────────────────────────────────────

  async list(query: UserListQuery): Promise<AdminUserListResult> {
    const where: Prisma.UserWhereInput = {}
    if (query.role) where.role = query.role
    if (query.status) where.status = query.status
    if (query.signupAfter || query.signupBefore) {
      where.createdAt = {
        ...(query.signupAfter ? { gte: query.signupAfter } : {}),
        ...(query.signupBefore ? { lte: query.signupBefore } : {}),
      }
    }
    if (query.lastActiveAfter || query.lastActiveBefore) {
      where.lastLoginAt = {
        ...(query.lastActiveAfter ? { gte: query.lastActiveAfter } : {}),
        ...(query.lastActiveBefore ? { lte: query.lastActiveBefore } : {}),
      }
    }
    if (query.hasIntegration) {
      where.integrations = { some: { provider: query.hasIntegration } }
    }
    if (query.q) {
      // ILIKE against the pg_trgm GIN indexes on User.email / Profile.fullName.
      where.OR = [
        { email: { contains: query.q, mode: 'insensitive' } },
        { profile: { fullName: { contains: query.q, mode: 'insensitive' } } },
      ]
    }

    const cursor = query.cursor ? decodeCursor(query.cursor) : null
    const rows = await this.prisma.user.findMany({
      where,
      include: { profile: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
      ...(cursor ? { cursor: { id: cursor.id }, skip: 1 } : {}),
    })

    const hasMore = rows.length > query.limit
    const page = rows.slice(0, query.limit)
    const last = page.at(-1)
    return {
      data: page.map((u) => this.toListItem(u)),
      pageInfo: {
        nextCursor: hasMore && last ? encodeCursor(last.createdAt, last.id) : null,
      },
    }
  }

  async getDetail(userId: string): Promise<AdminUserDetail> {
    const user = await this.requireUser(userId)
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    const [classrooms, students, lessonPlans, aiAgg, sessions, pendingDeletion] =
      await Promise.all([
        this.prisma.classroom.count({ where: { teacherId: userId, deletedAt: null } }),
        this.prisma.student.count({ where: { createdById: userId, deletedAt: null } }),
        this.prisma.lessonPlan.count({ where: { ownerId: userId, deletedAt: null } }),
        this.prisma.aiUsageEvent.aggregate({
          where: { userId, createdAt: { gte: since } },
          _count: { _all: true },
          _sum: { estimatedCostUsd: true },
        }),
        this.sessions.listForUser(userId),
        this.prisma.dataSubjectRequest.findFirst({
          where: { userId, kind: DSRKind.DELETE, status: DSRStatus.PENDING },
        }),
      ])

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
      schoolName: user.profile?.schoolName ?? null,
      subject: user.profile?.subject ?? null,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
      deletedAt: user.deletedAt?.toISOString() ?? null,
      counts: {
        classrooms,
        students,
        lessonPlans,
        aiCalls30d: aiAgg._count._all,
        aiCostUsd30d: Number(aiAgg._sum.estimatedCostUsd ?? 0),
      },
      recentSessions: sessions.slice(0, 5).map((s) => this.toSessionInfo(s)),
      pendingDeletionAt: pendingDeletion?.scheduledFor?.toISOString() ?? null,
    }
  }

  async getSessions(userId: string): Promise<AdminSessionInfo[]> {
    await this.requireUser(userId)
    const sessions = await this.sessions.listForUser(userId)
    return sessions.map((s) => this.toSessionInfo(s))
  }

  async getTimeline(userId: string, query: TimelineQuery): Promise<AdminUserTimelineResult> {
    await this.requireUser(userId)
    const cursor = query.cursor ? decodeCursor(query.cursor) : null
    const before = cursor ? new Date(cursor.at) : new Date()
    const take = query.limit + 1
    const atFilter = { createdAt: { lte: before } }

    const [sessions, aiCalls, lessons, resources, audits] = await Promise.all([
      this.prisma.session.findMany({
        where: { userId, ...atFilter },
        orderBy: { createdAt: 'desc' },
        take,
      }),
      this.prisma.aiUsageEvent.findMany({
        where: { userId, ...atFilter },
        orderBy: { createdAt: 'desc' },
        take,
        select: { id: true, createdAt: true, feature: true, model: true },
      }),
      this.prisma.lessonPlan.findMany({
        where: { ownerId: userId, ...atFilter },
        orderBy: { createdAt: 'desc' },
        take,
        select: { id: true, createdAt: true },
      }),
      this.prisma.resource.findMany({
        where: { ownerId: userId, ...atFilter },
        orderBy: { createdAt: 'desc' },
        take,
        select: { id: true, createdAt: true },
      }),
      this.prisma.adminAuditLog.findMany({
        where: { targetType: 'User', targetId: userId, ...atFilter },
        orderBy: { createdAt: 'desc' },
        take,
        select: { id: true, createdAt: true, action: true },
      }),
    ])

    const merged: AdminUserTimelineEntry[] = [
      ...sessions.map((s) => ({
        id: `session:${s.id}`,
        kind: 'session' as const,
        at: s.createdAt.toISOString(),
        summary: 'Session started',
        refUrl: null,
      })),
      ...aiCalls.map((a) => ({
        id: `ai:${a.id}`,
        kind: 'ai_call' as const,
        at: a.createdAt.toISOString(),
        summary: `AI request: ${a.feature} (${a.model})`,
        refUrl: null,
      })),
      ...lessons.map((l) => ({
        id: `lesson:${l.id}`,
        kind: 'content' as const,
        at: l.createdAt.toISOString(),
        summary: 'Created a lesson plan',
        refUrl: `/lessons/${l.id}`,
      })),
      ...resources.map((r) => ({
        id: `resource:${r.id}`,
        kind: 'content' as const,
        at: r.createdAt.toISOString(),
        summary: 'Created a resource',
        refUrl: `/resources/${r.id}`,
      })),
      ...audits.map((a) => ({
        id: `audit:${a.id}`,
        kind: 'audit' as const,
        at: a.createdAt.toISOString(),
        summary: `Admin action: ${a.action}`,
        refUrl: null,
      })),
    ]

    merged.sort((x, y) => (x.at === y.at ? (x.id < y.id ? 1 : -1) : x.at < y.at ? 1 : -1))
    // Drop anything at-or-after the cursor tuple (we over-fetched with `lte`).
    const filtered = cursor
      ? merged.filter((e) => e.at < cursor.at || (e.at === cursor.at && e.id < cursor.id))
      : merged

    const hasMore = filtered.length > query.limit
    const page = filtered.slice(0, query.limit)
    const last = page.at(-1)
    return {
      data: page,
      pageInfo: { nextCursor: hasMore && last ? encodeCursor(last.at, last.id) : null },
    }
  }

  // ─── Writes ───────────────────────────────────────────────────────────────

  /**
   * Partial update of `fullName` / `role` / `status`. Per-field permissions are
   * enforced here because a single route-level `@RequirePermission` cannot
   * express them. Returns before/after snapshots for the audit interceptor.
   */
  async update(
    targetId: string,
    patch: UpdateUserInput,
    admin: AuthUser,
  ): Promise<{ before: unknown; after: unknown; detail: AdminUserDetail }> {
    const user = await this.requireUser(targetId)

    if (patch.role !== undefined) {
      if (targetId === admin.userId) {
        throw new BusinessException({
          status: 403,
          code: ErrorCodes.SELF_MODIFICATION_DENIED,
          message: 'You cannot change your own role',
        })
      }
      await this.requirePermission(admin, 'users:role_change')
    }
    if (patch.status !== undefined) {
      const needed = patch.status === UserStatus.DEACTIVATED ? 'users:delete' : 'users:suspend'
      await this.requirePermission(admin, needed)
      this.assertTransition(user.status, patch.status)
    }

    const before = {
      role: user.role,
      status: user.status,
      fullName: user.profile?.fullName ?? null,
    }

    const accountData: { role?: typeof user.role; status?: UserStatus } = {}
    if (patch.role !== undefined) accountData.role = patch.role
    if (patch.status !== undefined) accountData.status = patch.status
    if (Object.keys(accountData).length > 0) {
      await this.auth.adminUpdateAccount(targetId, accountData)
    }
    if (patch.fullName !== undefined) {
      // Profile.fullName has no soft-delete/cascade concern — a direct write is
      // safe and avoids coupling to the self-service profile schema.
      await this.prisma.profile.update({
        where: { userId: targetId },
        data: { fullName: patch.fullName },
      })
    }
    // Moving a user out of ACTIVE invalidates their live sessions.
    if (patch.status && patch.status !== UserStatus.ACTIVE) {
      await this.auth.logoutAll(targetId)
    }

    const detail = await this.getDetail(targetId)
    return {
      before,
      after: { role: detail.role, status: detail.status, fullName: detail.fullName },
      detail,
    }
  }

  /** Apply one lifecycle action to one user. Shared by single + bulk paths. */
  async applyLifecycleAction(
    targetId: string,
    action: LifecycleAction,
  ): Promise<{ before: unknown; after: unknown }> {
    const user = await this.requireUser(targetId)

    if (action === 'suspend') {
      const before = { status: user.status }
      if (user.status !== UserStatus.SUSPENDED) {
        await this.auth.adminUpdateAccount(targetId, { status: UserStatus.SUSPENDED })
      }
      await this.auth.logoutAll(targetId)
      return { before, after: { status: UserStatus.SUSPENDED } }
    }
    if (action === 'unsuspend') {
      const before = { status: user.status }
      if (user.status === UserStatus.SUSPENDED) {
        await this.auth.adminUpdateAccount(targetId, { status: UserStatus.ACTIVE })
      }
      return { before, after: { status: UserStatus.ACTIVE } }
    }
    // force_logout
    await this.auth.logoutAll(targetId)
    return { before: { sessionsRevoked: false }, after: { sessionsRevoked: true } }
  }

  /** Issue a password-reset token and email it. Does not change the password. */
  async resetPassword(targetId: string): Promise<{ email: string }> {
    const user = await this.requireUser(targetId)
    const token = randomBytes(32).toString('base64url')
    const tokenHash = createHash('sha256').update(token).digest('hex')
    await this.redis.setJson(`pwreset:${tokenHash}`, { userId: targetId }, 60 * 60)
    const resetUrl = appUrl(this.env.get('FRONTEND_PUBLIC_URL'), `/reset-password?token=${token}`)
    await this.email.enqueue({
      userId: targetId,
      to: user.email,
      locale: user.profile?.uiLocale.toLowerCase(),
      template: 'password-reset',
      topic: 'security',
      props: { fullName: user.profile?.fullName ?? '', url: resetUrl, resetUrl },
    })
    return { email: user.email }
  }

  /** Re-send the email verification link (no-op if already verified). */
  async resendVerification(
    targetId: string,
  ): Promise<{ email: string; sent: 'email' | 'none' }> {
    const user = await this.requireUser(targetId)
    if (user.emailVerifiedAt) return { email: user.email, sent: 'none' }
    const token = randomBytes(32).toString('base64url')
    const tokenHash = createHash('sha256').update(token).digest('hex')
    await this.redis.setJson(`emailverify:${tokenHash}`, { userId: targetId }, 24 * 60 * 60)
    const verifyUrl = appUrl(this.env.get('FRONTEND_PUBLIC_URL'), `/verify-email?token=${token}`)
    await this.email.enqueue({
      userId: targetId,
      to: user.email,
      locale: user.profile?.uiLocale.toLowerCase(),
      template: 'verify-email',
      topic: 'security',
      props: { fullName: user.profile?.fullName ?? '', url: verifyUrl, verifyUrl },
    })
    return { email: user.email, sent: 'email' }
  }

  /** Schedule deletion: create a PENDING DELETE DSR; do NOT hard-delete here. */
  async scheduleDeletion(
    targetId: string,
    adminId: string,
  ): Promise<{ dsrId: string; scheduledFor: string }> {
    await this.requireUser(targetId)
    const existing = await this.prisma.dataSubjectRequest.findFirst({
      where: { userId: targetId, kind: DSRKind.DELETE, status: DSRStatus.PENDING },
    })
    if (existing) {
      throw new BusinessException({
        status: 409,
        code: ErrorCodes.CONFLICT,
        message: 'A deletion is already scheduled for this user',
      })
    }
    const scheduledFor = new Date(
      Date.now() + this.env.get('GDPR_DELETE_GRACE_DAYS') * 24 * 60 * 60 * 1000,
    )
    const dsr = await this.prisma.dataSubjectRequest.create({
      data: {
        userId: targetId,
        kind: DSRKind.DELETE,
        status: DSRStatus.PENDING,
        scheduledFor,
        handledById: adminId,
      },
    })
    return { dsrId: dsr.id, scheduledFor: scheduledFor.toISOString() }
  }

  /** Cancel a pending scheduled deletion. */
  async restore(targetId: string): Promise<{ dsrId: string }> {
    const dsr = await this.prisma.dataSubjectRequest.findFirst({
      where: { userId: targetId, kind: DSRKind.DELETE, status: DSRStatus.PENDING },
    })
    if (!dsr) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'No pending deletion to cancel',
      })
    }
    await this.prisma.dataSubjectRequest.update({
      where: { id: dsr.id },
      data: { status: DSRStatus.CANCELLED },
    })
    return { dsrId: dsr.id }
  }

  /**
   * Bulk lifecycle action. Inline at/under {@link BULK_INLINE_THRESHOLD}; above
   * it, enqueued onto the `admin` queue so the HTTP thread is never blocked.
   */
  async bulk(input: BulkUserActionInput, admin: AuthUser, actor: AdminJobActor): Promise<AdminBulkResult> {
    const perm = input.action === 'force_logout' ? 'users:force_logout' : 'users:suspend'
    await this.requirePermission(admin, perm)

    const ids = [...new Set(input.ids)]

    if (ids.length > BULK_INLINE_THRESHOLD) {
      const jobId = await this.adminJobs.enqueueBulkUserAction({
        userId: actor.adminId,
        action: input.action,
        targetIds: ids,
        reason: input.reason,
        actor,
      })
      return { mode: 'queued', action: input.action, count: ids.length, jobId }
    }

    const results: Array<{ id: string; ok: boolean; error?: string }> = []
    for (const id of ids) {
      try {
        await this.applyLifecycleAction(id, input.action)
        results.push({ id, ok: true })
      } catch (err) {
        results.push({
          id,
          ok: false,
          error: err instanceof Error ? err.message : 'failed',
        })
      }
    }
    return { mode: 'inline', action: input.action, count: ids.length, results }
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private async requireUser(userId: string): Promise<UserWithProfile> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    })
    if (!user) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'User not found',
      })
    }
    return user
  }

  private async requirePermission(admin: AuthUser, key: string): Promise<void> {
    const ok = await this.permissions.hasPermission(admin.userId, admin.role, key)
    if (!ok) {
      throw new BusinessException({
        status: 403,
        code: ErrorCodes.FORBIDDEN,
        message: `Missing required permission: ${key}`,
        details: { requiredPermission: key },
      })
    }
  }

  private assertTransition(from: UserStatus, to: UserStatus): void {
    if (!ALLOWED_TRANSITIONS[from].includes(to)) {
      throw new BusinessException({
        status: 422,
        code: ErrorCodes.INVALID_STATE_TRANSITION,
        message: `Cannot change status from ${from} to ${to}`,
      })
    }
  }

  private toListItem(user: UserWithProfile): AdminUserListItem {
    return {
      id: user.id,
      email: user.email,
      fullName: user.profile?.fullName ?? '',
      role: user.role,
      status: user.status,
      createdAt: user.createdAt.toISOString(),
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
      deletedAt: user.deletedAt?.toISOString() ?? null,
    }
  }

  private toSessionInfo(s: {
    id: string
    userAgent: string | null
    ipAddress: string | null
    createdAt: Date
    lastSeenAt: Date
    revokedAt: Date | null
    live: boolean
  }): AdminSessionInfo {
    return {
      id: s.id,
      userAgent: s.userAgent,
      ipAddress: s.ipAddress,
      createdAt: s.createdAt.toISOString(),
      lastSeenAt: s.lastSeenAt.toISOString(),
      revokedAt: s.revokedAt?.toISOString() ?? null,
      live: s.live,
    }
  }
}
