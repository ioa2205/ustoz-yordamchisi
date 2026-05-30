import { Controller, Get, Query } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { NoAudit } from '../../../common/decorators/no-audit.decorator.js'
import { RequirePermission } from '../../../common/decorators/require-permission.decorator.js'
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js'
import { trendsQuerySchema, type TrendsQuery } from './dashboard.schemas.js'
import { DashboardService } from './dashboard.service.js'
import type {
  AnomalyEntry,
  DashboardOverview,
  SystemHealth,
  TrendsResult,
} from './dashboard.types.js'

@ApiTags('admin/dashboard')
@Controller('admin/dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('overview')
  @RequirePermission('users:read')
  @NoAudit('read-only')
  overview(): Promise<DashboardOverview> {
    return this.dashboard.overview()
  }

  @Get('trends')
  @RequirePermission('users:read')
  @NoAudit('read-only')
  trends(
    @Query(new ZodValidationPipe(trendsQuerySchema)) query: TrendsQuery,
  ): Promise<TrendsResult> {
    return this.dashboard.trends(query.metric, query.range)
  }

  @Get('system-health')
  @RequirePermission('ops:queue_admin')
  @NoAudit('read-only')
  systemHealth(): Promise<SystemHealth> {
    return this.dashboard.systemHealth()
  }

  @Get('anomalies')
  @RequirePermission('users:read')
  @NoAudit('read-only')
  anomalies(): Promise<AnomalyEntry[]> {
    return this.dashboard.anomalies()
  }
}
