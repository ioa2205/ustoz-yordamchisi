import { Injectable, Logger } from '@nestjs/common'
import { Role } from '@prisma/client'
import { BusinessException } from '../../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../../common/errors/error-codes.js'
import {
  PermissionService,
  RBAC_INVALIDATION_CHANNEL,
} from '../../../common/rbac/permission.service.js'
import { PrismaService } from '../../../prisma/prisma.service.js'
import { RedisService } from '../../../redis/redis.service.js'
import type { CreateGrantInput, UpdateRolePermissionsInput } from './permissions.schemas.js'
import type {
  AdminGrantInfo,
  PermissionCategory,
  RolePermissionMapping,
} from './permissions.types.js'

/** A break-glass grant may not outlive this window. */
const MAX_GRANT_MS = 24 * 60 * 60 * 1000

@Injectable()
export class AdminPermissionsService {
  private readonly logger = new Logger(AdminPermissionsService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly permissions: PermissionService,
  ) {}

  // ─── Reads ────────────────────────────────────────────────────────────────

  async listPermissions(): Promise<PermissionCategory[]> {
    const rows = await this.prisma.permission.findMany({
      orderBy: [{ category: 'asc' }, { key: 'asc' }],
    })
    const byCategory = new Map<string, PermissionCategory>()
    for (const row of rows) {
      let cat = byCategory.get(row.category)
      if (!cat) {
        cat = { category: row.category, permissions: [] }
        byCategory.set(row.category, cat)
      }
      cat.permissions.push({ key: row.key, description: row.description })
    }
    return [...byCategory.values()]
  }

  async listRoleMappings(): Promise<RolePermissionMapping[]> {
    const rows = await this.prisma.rolePermission.findMany({
      orderBy: { permissionKey: 'asc' },
    })
    const byRole = new Map<Role, string[]>()
    for (const role of Object.values(Role)) byRole.set(role, [])
    for (const row of rows) byRole.get(row.role)?.push(row.permissionKey)
    return [...byRole.entries()].map(([role, permissionKeys]) => ({ role, permissionKeys }))
  }

  async listActiveGrants(): Promise<AdminGrantInfo[]> {
    const rows = await this.prisma.adminGrant.findMany({
      where: { revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
      include: { grantee: { select: { email: true } } },
    })
    return rows.map((r) => this.serializeGrant(r, r.grantee.email))
  }

  // ─── Writes ───────────────────────────────────────────────────────────────

  /** Replace the entire permission set for a role. */
  async updateRole(
    roleRaw: string,
    input: UpdateRolePermissionsInput,
  ): Promise<RolePermissionMapping> {
    const role = this.parseRole(roleRaw)
    const keys = [...new Set(input.permissionKeys)]

    if (keys.length > 0) {
      const found = await this.prisma.permission.findMany({
        where: { key: { in: keys } },
        select: { key: true },
      })
      if (found.length !== keys.length) {
        const known = new Set(found.map((p) => p.key))
        throw new BusinessException({
          status: 422,
          code: ErrorCodes.BUSINESS_RULE_VIOLATION,
          message: 'One or more permission keys are unknown',
          details: { unknown: keys.filter((k) => !known.has(k)) },
        })
      }
    }

    await this.prisma.$transaction([
      this.prisma.rolePermission.deleteMany({ where: { role } }),
      this.prisma.rolePermission.createMany({
        data: keys.map((key) => ({ role, permissionKey: key })),
      }),
    ])

    await this.invalidate(role)
    return { role, permissionKeys: keys }
  }

  /** Create a time-limited grant (≤ 24h). */
  async createGrant(granterId: string, input: CreateGrantInput): Promise<AdminGrantInfo> {
    if (input.granteeId === granterId) {
      throw new BusinessException({
        status: 403,
        code: ErrorCodes.SELF_MODIFICATION_DENIED,
        message: 'You cannot grant permissions to yourself',
      })
    }
    const deltaMs = input.expiresAt.getTime() - Date.now()
    if (deltaMs <= 0) {
      throw new BusinessException({
        status: 422,
        code: ErrorCodes.BUSINESS_RULE_VIOLATION,
        message: 'expiresAt must be in the future',
      })
    }
    if (deltaMs > MAX_GRANT_MS) {
      throw new BusinessException({
        status: 422,
        code: ErrorCodes.BUSINESS_RULE_VIOLATION,
        message: 'A grant may not exceed 24 hours',
      })
    }

    const [grantee, permission] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: input.granteeId }, select: { email: true } }),
      this.prisma.permission.findUnique({ where: { key: input.permissionKey } }),
    ])
    if (!grantee) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Grantee user not found',
      })
    }
    if (!permission) {
      throw new BusinessException({
        status: 422,
        code: ErrorCodes.BUSINESS_RULE_VIOLATION,
        message: `Unknown permission key: ${input.permissionKey}`,
      })
    }

    const grant = await this.prisma.adminGrant.create({
      data: {
        granterId,
        granteeId: input.granteeId,
        permissionKey: input.permissionKey,
        reason: input.reason,
        expiresAt: input.expiresAt,
      },
    })
    await this.invalidate('all')
    return this.serializeGrant(grant, grantee.email)
  }

  /** Revoke an active grant. */
  async revokeGrant(id: string): Promise<AdminGrantInfo> {
    const grant = await this.prisma.adminGrant.findUnique({
      where: { id },
      include: { grantee: { select: { email: true } } },
    })
    if (!grant) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Grant not found',
      })
    }
    if (grant.revokedAt) {
      throw new BusinessException({
        status: 409,
        code: ErrorCodes.CONFLICT,
        message: 'Grant is already revoked',
      })
    }
    const updated = await this.prisma.adminGrant.update({
      where: { id },
      data: { revokedAt: new Date() },
    })
    await this.invalidate('all')
    return this.serializeGrant(updated, grant.grantee.email)
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private parseRole(raw: string): Role {
    if (!(Object.values(Role) as string[]).includes(raw)) {
      throw new BusinessException({
        status: 400,
        code: ErrorCodes.VALIDATION_ERROR,
        message: `Unknown role: ${raw}`,
      })
    }
    return raw as Role
  }

  /** Bust the PermissionGuard cache locally and across instances. */
  private async invalidate(target: Role | 'all'): Promise<void> {
    this.permissions.invalidateRole(target)
    try {
      await this.redis.client.publish(RBAC_INVALIDATION_CHANNEL, target)
    } catch (err) {
      this.logger.warn(
        { err: err instanceof Error ? err.message : String(err) },
        'failed to publish permission invalidation',
      )
    }
  }

  private serializeGrant(
    grant: {
      id: string
      granteeId: string
      permissionKey: string
      reason: string
      granterId: string
      expiresAt: Date
      revokedAt: Date | null
      createdAt: Date
    },
    granteeEmail: string,
  ): AdminGrantInfo {
    return {
      id: grant.id,
      granteeId: grant.granteeId,
      granteeEmail,
      permissionKey: grant.permissionKey,
      reason: grant.reason,
      granterId: grant.granterId,
      expiresAt: grant.expiresAt.toISOString(),
      revokedAt: grant.revokedAt?.toISOString() ?? null,
      createdAt: grant.createdAt.toISOString(),
    }
  }
}
