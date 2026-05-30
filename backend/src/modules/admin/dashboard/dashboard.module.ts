import { Module } from '@nestjs/common'
import { ConfigModule } from '../../../config/config.module.js'
import { AdminOpsModule } from '../ops/ops.module.js'
import { DashboardController } from './dashboard.controller.js'
import { DashboardService } from './dashboard.service.js'

@Module({
  imports: [ConfigModule, AdminOpsModule],
  controllers: [DashboardController],
  providers: [DashboardService],
  exports: [DashboardService],
})
export class AdminDashboardModule {}
