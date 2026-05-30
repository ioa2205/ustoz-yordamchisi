import { Module } from '@nestjs/common'
import { FeatureFlagService } from '../../../common/feature-flag.service.js'
import { AdminFlagsController } from './flags.controller.js'
import { AdminFlagsService } from './flags.service.js'

/**
 * Feature flag management. `FeatureFlagService` (evaluation) is registered here
 * and exported so application code can resolve `isEnabled(...)`.
 */
@Module({
  controllers: [AdminFlagsController],
  providers: [AdminFlagsService, FeatureFlagService],
  exports: [AdminFlagsService, FeatureFlagService],
})
export class AdminFlagsModule {}
