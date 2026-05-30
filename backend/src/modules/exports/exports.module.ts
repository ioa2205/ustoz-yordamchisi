import { Global, Module } from '@nestjs/common'
import { FilesModule } from '../files/files.module.js'
import { ExportsService } from './exports.service.js'

/**
 * Phase 15 — export pipeline. Wraps the export queue producer and exposes a
 * resource-agnostic enqueue API to feature controllers (lessons, resources,
 * presentations, quizzes). The worker side lives in
 * `jobs/processors/export.processor.ts`, which renders the artifact and
 * uploads it under `private/exports/<userId>/<jobId>/`.
 *
 * Marked `@Global` so feature modules can inject `ExportsService` without
 * each having to import this module explicitly.
 */
@Global()
@Module({
  imports: [FilesModule],
  providers: [ExportsService],
  exports: [ExportsService],
})
export class ExportsModule {}
