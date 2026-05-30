import { Controller, Get, Query } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { NoAudit } from '../../../common/decorators/no-audit.decorator.js'
import { RequirePermission } from '../../../common/decorators/require-permission.decorator.js'
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js'
import { slowQueriesQuerySchema, type SlowQueriesQuery } from './ops.schemas.js'
import { DbService } from './db.service.js'
import type { DbConnectionSummary, SlowQuery } from './ops.types.js'

@ApiTags('admin/ops')
@Controller('admin/ops/db')
export class AdminDbController {
  constructor(private readonly db: DbService) {}

  @Get('slow-queries')
  @RequirePermission('ops:db_inspect')
  @NoAudit('read-only')
  slowQueries(
    @Query(new ZodValidationPipe(slowQueriesQuerySchema)) query: SlowQueriesQuery,
  ): Promise<{ available: boolean; queries: SlowQuery[] }> {
    return this.db.slowQueries(query.limit)
  }

  @Get('connections')
  @RequirePermission('ops:db_inspect')
  @NoAudit('read-only')
  connections(): Promise<DbConnectionSummary> {
    return this.db.connections()
  }
}
