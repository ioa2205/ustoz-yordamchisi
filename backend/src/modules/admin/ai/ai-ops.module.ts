import { Module } from '@nestjs/common'
import { ConfigModule } from '../../../config/config.module.js'
import { AdminOpsModule } from '../ops/ops.module.js'
import { AiOpsController } from './ai-ops.controller.js'
import { AiOpsService } from './ai-ops.service.js'

@Module({
  imports: [ConfigModule, AdminOpsModule],
  controllers: [AiOpsController],
  providers: [AiOpsService],
  exports: [AiOpsService],
})
export class AdminAiModule {}
