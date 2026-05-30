import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { AuditAction } from '../../../common/decorators/audit-action.decorator.js'
import { AuditContext, type AdminAuditContext } from '../../../common/decorators/audit-context.decorator.js'
import { NoAudit } from '../../../common/decorators/no-audit.decorator.js'
import { RequirePermission } from '../../../common/decorators/require-permission.decorator.js'
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js'
import {
  createGrantSchema,
  updateRolePermissionsSchema,
  type CreateGrantInput,
  type UpdateRolePermissionsInput,
} from './permissions.schemas.js'
import { AdminPermissionsService } from './permissions.service.js'
import type {
  AdminGrantInfo,
  PermissionCategory,
  RolePermissionMapping,
} from './permissions.types.js'
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js'
import type { AuthUser } from '../../../common/types/auth.types.js'

@ApiTags('admin/permissions')
@Controller('admin/permissions')
export class AdminPermissionsController {
  constructor(private readonly permissions: AdminPermissionsService) {}

  @Get()
  @RequirePermission('audit:read')
  @NoAudit('read-only')
  listPermissions(): Promise<PermissionCategory[]> {
    return this.permissions.listPermissions()
  }

  @Get('roles')
  @RequirePermission('audit:read')
  @NoAudit('read-only')
  listRoles(): Promise<RolePermissionMapping[]> {
    return this.permissions.listRoleMappings()
  }

  @Get('grants/active')
  @RequirePermission('audit:read')
  @NoAudit('read-only')
  listActiveGrants(): Promise<AdminGrantInfo[]> {
    return this.permissions.listActiveGrants()
  }

  /** Replace a role's permission set — treated as a critical change. */
  @Patch('roles/:role')
  @RequirePermission('grants:create')
  @AuditAction('permissions.role.update')
  async updateRole(
    @Param('role') role: string,
    @Body(new ZodValidationPipe(updateRolePermissionsSchema)) body: UpdateRolePermissionsInput,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<RolePermissionMapping> {
    const result = await this.permissions.updateRole(role, body)
    audit.targetType = 'Role'
    audit.targetId = role
    audit.after = result
    return result
  }

  @Post('grants')
  @HttpCode(200)
  @RequirePermission('grants:create')
  @AuditAction('grants.create')
  async createGrant(
    @Body(new ZodValidationPipe(createGrantSchema)) body: CreateGrantInput,
    @CurrentUser() admin: AuthUser,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<AdminGrantInfo> {
    const grant = await this.permissions.createGrant(admin.impersonator ?? admin.userId, body)
    audit.targetType = 'AdminGrant'
    audit.targetId = grant.id
    audit.after = grant
    return grant
  }

  @Delete('grants/:id')
  @HttpCode(200)
  @RequirePermission('grants:create')
  @AuditAction('grants.revoke')
  async revokeGrant(
    @Param('id') id: string,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<AdminGrantInfo> {
    const grant = await this.permissions.revokeGrant(id)
    audit.targetType = 'AdminGrant'
    audit.after = grant
    return grant
  }
}
