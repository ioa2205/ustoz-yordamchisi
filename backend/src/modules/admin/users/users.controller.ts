import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { AuditAction } from '../../../common/decorators/audit-action.decorator.js'
import { AuditContext, type AdminAuditContext } from '../../../common/decorators/audit-context.decorator.js'
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js'
import { NoAudit } from '../../../common/decorators/no-audit.decorator.js'
import { RequirePermission } from '../../../common/decorators/require-permission.decorator.js'
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../../common/types/auth.types.js'
import {
  reasonSchema,
  timelineQuerySchema,
  updateUserSchema,
  userListQuerySchema,
  type ReasonInput,
  type TimelineQuery,
  type UpdateUserInput,
  type UserListQuery,
} from './users.schemas.js'
import { AdminUsersService } from './users.service.js'
import type {
  AdminSessionInfo,
  AdminUserDetail,
  AdminUserListResult,
  AdminUserTimelineResult,
} from './users.types.js'

@ApiTags('admin/users')
@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly users: AdminUsersService) {}

  @Get()
  @RequirePermission('users:read')
  @NoAudit('read-only')
  list(
    @Query(new ZodValidationPipe(userListQuerySchema)) query: UserListQuery,
  ): Promise<AdminUserListResult> {
    return this.users.list(query)
  }

  @Get(':id')
  @RequirePermission('users:read')
  @NoAudit('read-only')
  getDetail(@Param('id') id: string): Promise<AdminUserDetail> {
    return this.users.getDetail(id)
  }

  @Get(':id/timeline')
  @RequirePermission('users:read')
  @NoAudit('read-only')
  getTimeline(
    @Param('id') id: string,
    @Query(new ZodValidationPipe(timelineQuerySchema)) query: TimelineQuery,
  ): Promise<AdminUserTimelineResult> {
    return this.users.getTimeline(id, query)
  }

  @Get(':id/sessions')
  @RequirePermission('users:read')
  @NoAudit('read-only')
  getSessions(@Param('id') id: string): Promise<AdminSessionInfo[]> {
    return this.users.getSessions(id)
  }

  @Patch(':id')
  @RequirePermission('users:read')
  @AuditAction('user.update')
  async update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateUserSchema)) body: UpdateUserInput,
    @CurrentUser() admin: AuthUser,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<AdminUserDetail> {
    const { before, after, detail } = await this.users.update(id, body, admin)
    audit.targetType = 'User'
    audit.before = before
    audit.after = after
    return detail
  }

  @Post(':id/suspend')
  @HttpCode(200)
  @RequirePermission('users:suspend')
  @AuditAction('user.suspend')
  async suspend(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(reasonSchema)) _body: ReasonInput,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<{ before: unknown; after: unknown }> {
    const result = await this.users.applyLifecycleAction(id, 'suspend')
    audit.targetType = 'User'
    audit.before = result.before
    audit.after = result.after
    return result
  }

  @Post(':id/unsuspend')
  @HttpCode(200)
  @RequirePermission('users:suspend')
  @AuditAction('user.unsuspend')
  async unsuspend(
    @Param('id') id: string,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<{ before: unknown; after: unknown }> {
    const result = await this.users.applyLifecycleAction(id, 'unsuspend')
    audit.targetType = 'User'
    audit.before = result.before
    audit.after = result.after
    return result
  }

  @Post(':id/force-logout')
  @HttpCode(200)
  @RequirePermission('users:force_logout')
  @AuditAction('user.force_logout')
  async forceLogout(
    @Param('id') id: string,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<{ before: unknown; after: unknown }> {
    const result = await this.users.applyLifecycleAction(id, 'force_logout')
    audit.targetType = 'User'
    audit.before = result.before
    audit.after = result.after
    return result
  }

  @Post(':id/reset-password')
  @HttpCode(200)
  @RequirePermission('users:reset_password')
  @AuditAction('user.reset_password')
  resetPassword(@Param('id') id: string): Promise<{ email: string }> {
    return this.users.resetPassword(id)
  }

  @Post(':id/resend-verification')
  @HttpCode(200)
  @RequirePermission('users:reset_password')
  @AuditAction('user.resend_verification')
  resendVerification(
    @Param('id') id: string,
  ): Promise<{ email: string; sent: 'email' | 'none' }> {
    return this.users.resendVerification(id)
  }

  @Delete(':id')
  @HttpCode(200)
  @RequirePermission('users:delete')
  @AuditAction('user.delete.schedule')
  async scheduleDeletion(
    @Param('id') id: string,
    @CurrentUser() admin: AuthUser,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<{ dsrId: string; scheduledFor: string }> {
    const result = await this.users.scheduleDeletion(id, admin.impersonator ?? admin.userId)
    audit.targetType = 'User'
    audit.after = result
    return result
  }

  @Post(':id/restore')
  @HttpCode(200)
  @RequirePermission('users:delete')
  @AuditAction('user.delete.cancel')
  async restore(
    @Param('id') id: string,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<{ dsrId: string }> {
    const result = await this.users.restore(id)
    audit.targetType = 'User'
    audit.after = result
    return result
  }
}
