import { Injectable, Logger, OnModuleInit, type OnModuleDestroy } from '@nestjs/common'
import type { Redis } from 'ioredis'
import { disconnectRedis, reconnectRedis } from '../../runtime/reconnect.js'
import { Role } from '@prisma/client'
import { PrismaService } from '../../prisma/prisma.service.js'
import { RedisService } from '../../redis/redis.service.js'

const ROLE_PERMS_CACHE_TTL_MS = 60_000

/**
 * Redis pub/sub channel for role-permission cache invalidation. Publish a role
 * name to bust that role's cache across instances, or `all` to clear every role.
 */
export const RBAC_INVALIDATION_CHANNEL = 'rbac:role-perms:invalidate'
const INVALIDATION_CHANNEL = RBAC_INVALIDATION_CHANNEL

interface RoleCacheEntry {
  permissions: Set<string>
  cachedAt: number
}

/**
 * Resolves the effective permission set for a user. The effective set is
 * `RolePermission` for the user's role UNION any non-expired, non-revoked
 * `AdminGrant` rows targeting the user.
 *
 * SUPERADMIN short-circuits: it has every permission.
 *
 * Per-role bundle is cached in memory for 60s. Phase 11b's role-management
 * endpoint should publish on `rbac:role-perms:invalidate` to bust the cache
 * across instances.
 */
@Injectable()
export class PermissionService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PermissionService.name)
  private readonly roleCache = new Map<Role, RoleCacheEntry>()
  private subscriber: Redis | undefined

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async onModuleInit(): Promise<void> {
    // Best-effort cross-instance invalidation. Failure to subscribe is non-fatal
    // (we'd still expire by TTL); log and move on.
    try {
      const sub = this.redis.client.duplicate()
      this.subscriber = sub
      await sub.subscribe(INVALIDATION_CHANNEL)
      sub.on('message', (_channel, message) => {
        if (message === 'all') {
          this.roleCache.clear()
        } else {
          this.roleCache.delete(message as Role)
        }
      })
    } catch (err) {
      this.logger.warn(
        { err: (err as Error).message },
        'permission invalidation subscriber unavailable; falling back to TTL',
      )
    }
  }

  async pauseForIdle(): Promise<void> {
    if (this.subscriber) await disconnectRedis(this.subscriber)
  }

  async resumeAfterIdle(): Promise<void> {
    this.roleCache.clear()
    if (this.subscriber) await reconnectRedis(this.subscriber)
  }

  async onModuleDestroy(): Promise<void> {
    await this.pauseForIdle()
  }

  async hasPermission(userId: string, role: Role, permissionKey: string): Promise<boolean> {
    if (role === 'SUPERADMIN') return true

    const rolePerms = await this.getRolePermissions(role)
    if (rolePerms.has(permissionKey)) return true

    const now = new Date()
    const grant = await this.prisma.adminGrant.findFirst({
      where: {
        granteeId: userId,
        permissionKey,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      select: { id: true },
    })
    return grant !== null
  }

  invalidateRole(role: Role | 'all'): void {
    if (role === 'all') this.roleCache.clear()
    else this.roleCache.delete(role)
  }

  /**
   * Returns the user's full effective permission set (sorted). SUPERADMIN
   * resolves to every catalogued permission key; all other roles resolve to
   * their role bundle UNION any active (non-expired, non-revoked) grants.
   *
   * Used by `GET /admin/whoami` to drive admin-frontend UI gating.
   */
  async listEffectivePermissions(userId: string, role: Role): Promise<string[]> {
    if (role === 'SUPERADMIN') {
      const all = await this.prisma.permission.findMany({ select: { key: true } })
      return all.map((p) => p.key).sort()
    }

    const rolePerms = await this.getRolePermissions(role)
    const grants = await this.prisma.adminGrant.findMany({
      where: { granteeId: userId, revokedAt: null, expiresAt: { gt: new Date() } },
      select: { permissionKey: true },
    })
    return [...new Set([...rolePerms, ...grants.map((g) => g.permissionKey)])].sort()
  }

  private async getRolePermissions(role: Role): Promise<Set<string>> {
    const cached = this.roleCache.get(role)
    if (cached && Date.now() - cached.cachedAt < ROLE_PERMS_CACHE_TTL_MS) {
      return cached.permissions
    }
    const rows = await this.prisma.rolePermission.findMany({
      where: { role },
      select: { permissionKey: true },
    })
    const set = new Set(rows.map((r) => r.permissionKey))
    this.roleCache.set(role, { permissions: set, cachedAt: Date.now() })
    return set
  }
}
