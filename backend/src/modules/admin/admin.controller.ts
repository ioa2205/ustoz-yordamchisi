import { Controller, Get } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { CurrentUser } from '../../common/decorators/current-user.decorator.js'
import { NoAudit } from '../../common/decorators/no-audit.decorator.js'
import { RequirePermission } from '../../common/decorators/require-permission.decorator.js'
import { PermissionService } from '../../common/rbac/permission.service.js'
import type { AuthUser } from '../../common/types/auth.types.js'
import type { AdminWhoamiResponse } from './admin.types.js'

/**
 * Root admin controller — only `GET /admin/whoami` lives here. Every other
 * admin endpoint is owned by a sub-module under `modules/admin/*`.
 */
@ApiTags('admin')
@Controller('admin')
export class AdminController {
  constructor(private readonly permissions: PermissionService) {}

  /**
   * Returns the calling admin's effective role + permission set and any active
   * impersonation. The admin frontend (Phase 17b) uses this to gate UI.
   *
   * Gated on `users:read` — the lowest-common-denominator permission held by
   * every admin-panel role (SUPPORT, OPS, PRODUCT_VIEWER, SECURITY, ADMIN,
   * SUPERADMIN) — so plain TEACHER/STUDENT accounts get a 403.
   */
  @Get('whoami')
  @RequirePermission('users:read')
  @NoAudit('read-only')
  async whoami(@CurrentUser() user: AuthUser): Promise<AdminWhoamiResponse> {
    const permissions = await this.permissions.listEffectivePermissions(
      user.userId,
      user.role,
    )
    return {
      userId: user.impersonator ?? user.userId,
      role: user.role,
      permissions,
      impersonating: user.impersonator
        ? {
            targetUserId: user.userId,
            impersonationSessionId: user.impersonationSessionId ?? null,
          }
        : null,
    }
  }
}
