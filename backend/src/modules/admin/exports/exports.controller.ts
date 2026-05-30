import { Body, Controller, Get, HttpCode, Param, Post, Req } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import type { FastifyRequest } from 'fastify'
import { AuditAction } from '../../../common/decorators/audit-action.decorator.js'
import { AuditContext, type AdminAuditContext } from '../../../common/decorators/audit-context.decorator.js'
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js'
import { NoAudit } from '../../../common/decorators/no-audit.decorator.js'
import { RequirePermission } from '../../../common/decorators/require-permission.decorator.js'
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../../common/types/auth.types.js'
import { AdminJobsProducer } from '../../jobs/producers/admin-jobs.producer.js'
import { buildActor } from '../common/actor.js'
import { describeJob, type AdminJobStatus } from '../common/job-status.js'
import {
  aiUsageExportSchema,
  userExportSchema,
  type AiUsageExportInput,
  type UserExportInput,
} from './exports.schemas.js'

/**
 * Streamed CSV exports. Each request enqueues a job that writes the CSV to R2
 * via multipart upload (never buffering > 1MB) and returns a 24h signed URL.
 */
@ApiTags('admin/exports')
@Controller('admin/exports')
export class AdminExportsController {
  constructor(private readonly adminJobs: AdminJobsProducer) {}

  @Post('users')
  @HttpCode(200)
  @RequirePermission('users:export_data')
  @AuditAction('admin.export.users')
  async exportUsers(
    @Body(new ZodValidationPipe(userExportSchema)) body: UserExportInput,
    @CurrentUser() admin: AuthUser,
    @Req() req: FastifyRequest,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<{ jobId: string }> {
    const actor = buildActor(admin, req)
    const filter = JSON.parse(JSON.stringify(body.filter ?? {})) as Record<string, unknown>
    const jobId = await this.adminJobs.enqueueExport({
      userId: actor.adminId,
      exportKind: 'users',
      filter,
      actor,
    })
    audit.after = { jobId, filter }
    return { jobId }
  }

  @Post('ai-usage')
  @HttpCode(200)
  @RequirePermission('ai:view_costs')
  @AuditAction('admin.export.ai_usage')
  async exportAiUsage(
    @Body(new ZodValidationPipe(aiUsageExportSchema)) body: AiUsageExportInput,
    @CurrentUser() admin: AuthUser,
    @Req() req: FastifyRequest,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<{ jobId: string }> {
    const actor = buildActor(admin, req)
    const filter = JSON.parse(JSON.stringify(body.filter ?? {})) as Record<string, unknown>
    const jobId = await this.adminJobs.enqueueExport({
      userId: actor.adminId,
      exportKind: 'ai-usage',
      filter,
      actor,
    })
    audit.after = { jobId, filter }
    return { jobId }
  }

  @Get(':jobId')
  @RequirePermission('users:export_data')
  @NoAudit('read-only')
  async status(@Param('jobId') jobId: string): Promise<AdminJobStatus> {
    return describeJob(await this.adminJobs.getJob(jobId), jobId)
  }
}
