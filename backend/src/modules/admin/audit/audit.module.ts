import { Module } from '@nestjs/common'
import { AuditController } from './audit.controller.js'
import { AuditExportController } from './audit-export.controller.js'
import { AuditQueryService } from './audit.service.js'

/**
 * Audit search + export. `AdminJobsProducer` (export enqueue) comes from the
 * globally-exported `JobsModule`; Prisma is global.
 */
@Module({
  controllers: [AuditController, AuditExportController],
  providers: [AuditQueryService],
  exports: [AuditQueryService],
})
export class AdminAuditModule {}
