import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { AuditAction } from '../../../common/decorators/audit-action.decorator.js'
import { AuditContext, type AdminAuditContext } from '../../../common/decorators/audit-context.decorator.js'
import { NoAudit } from '../../../common/decorators/no-audit.decorator.js'
import { RequirePermission } from '../../../common/decorators/require-permission.decorator.js'
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js'
import {
  aiCostsQuerySchema,
  budgetOverrideSchema,
  topUsersQuerySchema,
  type AiCostsQuery,
  type BudgetOverrideInput,
  type TopUsersQuery,
} from './ai-ops.schemas.js'
import { AiOpsService } from './ai-ops.service.js'
import type { AiBudgetOverrideResult, AiCostsResult, AiTopUser } from './ai-ops.types.js'

@ApiTags('admin/ai')
@Controller('admin/ai')
export class AiOpsController {
  constructor(private readonly ai: AiOpsService) {}

  @Get('costs')
  @RequirePermission('ai:view_costs')
  @NoAudit('read-only')
  costs(
    @Query(new ZodValidationPipe(aiCostsQuerySchema)) query: AiCostsQuery,
  ): Promise<AiCostsResult> {
    return this.ai.costs(query.range, query.groupBy)
  }

  @Get('usage/users/top')
  @RequirePermission('ai:view_costs')
  @NoAudit('read-only')
  topUsers(
    @Query(new ZodValidationPipe(topUsersQuerySchema)) query: TopUsersQuery,
  ): Promise<AiTopUser[]> {
    return this.ai.topUsers(query.range, query.limit)
  }

  @Get('prompt-versions')
  @RequirePermission('ai:view_costs')
  @NoAudit('read-only')
  promptVersions(): Promise<{ available: boolean; versions: unknown }> {
    return this.ai.promptVersions()
  }

  @Post('jobs/:jobId/retry')
  @HttpCode(200)
  @RequirePermission('ai:retry_jobs')
  @AuditAction('ai.job.retry')
  async retryJob(
    @Param('jobId') jobId: string,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<{ retried: true }> {
    const result = await this.ai.retryJob(jobId)
    audit.targetType = 'BullJob'
    audit.targetId = `ai-generation:${jobId}`
    audit.after = result
    return result
  }

  @Post('budget/override')
  @HttpCode(200)
  @RequirePermission('ai:override_budget')
  @AuditAction('ai.budget.override')
  async overrideBudget(
    @Body(new ZodValidationPipe(budgetOverrideSchema)) body: BudgetOverrideInput,
    @AuditContext() audit: AdminAuditContext,
  ): Promise<AiBudgetOverrideResult> {
    const result = await this.ai.overrideBudget(body.date, body.newBudgetUsd, body.reason)
    audit.targetType = 'AiBudget'
    audit.targetId = body.date
    audit.after = result
    return result
  }
}
