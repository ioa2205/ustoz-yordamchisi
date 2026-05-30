import { Module } from '@nestjs/common'
import { AdminExportsController } from './exports.controller.js'

/** Streamed CSV exports. `AdminJobsProducer` is global (from `JobsModule`). */
@Module({
  controllers: [AdminExportsController],
})
export class AdminExportsModule {}
