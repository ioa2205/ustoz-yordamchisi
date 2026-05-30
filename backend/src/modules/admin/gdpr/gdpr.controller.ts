import { Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { AuditAction } from '../../../common/decorators/audit-action.decorator.js'
import { AuditContext, type AdminAuditContext } from '../../../common/decorators/audit-context.decorator.js'
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js'
import { NoAudit } from '../../../common/decorators/no-audit.decorator.js'
import { RequirePermission } from '../../../common/decorators/require-permission.decorator.js'
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../../common/types/auth.types.js'
import { gdprRequestsQuerySchema, type GdprRequestsQuery } from './gdpr.schemas.js'
import { GdprService } from './gdpr.service.js'
import type { DsrInfo } from './gdpr.types.js'

@ApiTags('admin/gdpr')
@Controller('admin/gdpr')
export class GdprController {
  constructor(private readonly gdpr: GdprService) {}

  @Post('users/:id/export')
  @HttpCode(200)
  @RequirePermission('gdpr:export')
  @AuditAction('gdpr.export.start')
  async startExport(
    @Param('id') userId: string,
    @CurrentUser() admin: AuthUser,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<{ dsrId: string; jobId: string }> {
    const result = await this.gdpr.startExport(userId, admin.impersonator ?? admin.userId)
    audit.targetType = 'User'
    audit.after = result
    return result
  }

  @Post('users/:id/delete')
  @HttpCode(200)
  @RequirePermission('gdpr:delete')
  @AuditAction('gdpr.delete.schedule')
  async scheduleDelete(
    @Param('id') userId: string,
    @CurrentUser() admin: AuthUser,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<{ dsrId: string; scheduledFor: string }> {
    const result = await this.gdpr.scheduleDelete(userId, admin.impersonator ?? admin.userId)
    audit.targetType = 'User'
    audit.after = result
    return result
  }

  @Post('requests/:id/cancel')
  @HttpCode(200)
  @RequirePermission('gdpr:export')
  @AuditAction('gdpr.cancel')
  async cancel(
    @Param('id') requestId: string,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<DsrInfo> {
    const result = await this.gdpr.cancel(requestId)
    audit.targetType = 'DataSubjectRequest'
    audit.after = result
    return result
  }

  @Get('requests')
  @RequirePermission('gdpr:export')
  @NoAudit('read-only')
  listRequests(
    @Query(new ZodValidationPipe(gdprRequestsQuerySchema)) query: GdprRequestsQuery,
  ): Promise<DsrInfo[]> {
    return this.gdpr.listRequests(query.status)
  }
}
