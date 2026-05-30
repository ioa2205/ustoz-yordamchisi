import { Controller, Get, Param, Query } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { NoAudit } from '../../../common/decorators/no-audit.decorator.js'
import { RequirePermission } from '../../../common/decorators/require-permission.decorator.js'
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js'
import { auditSearchQuerySchema, type AuditSearchQuery } from './audit.schemas.js'
import { AuditQueryService } from './audit.service.js'
import type {
  AdminAuditActionCount,
  AdminAuditEntry,
  AdminAuditSearchResult,
} from './audit.types.js'

@ApiTags('admin/audit')
@Controller('admin/audit')
export class AuditController {
  constructor(private readonly audit: AuditQueryService) {}

  @Get()
  @RequirePermission('audit:read')
  @NoAudit('read-only')
  search(
    @Query(new ZodValidationPipe(auditSearchQuerySchema)) query: AuditSearchQuery,
  ): Promise<AdminAuditSearchResult> {
    return this.audit.search(query)
  }

  /** Distinct action keys with counts — powers the filter UI. */
  @Get('actions')
  @RequirePermission('audit:read')
  @NoAudit('read-only')
  actions(): Promise<AdminAuditActionCount[]> {
    return this.audit.actionCounts()
  }

  @Get(':id')
  @RequirePermission('audit:read')
  @NoAudit('read-only')
  getById(@Param('id') id: string): Promise<AdminAuditEntry> {
    return this.audit.getById(id)
  }
}
