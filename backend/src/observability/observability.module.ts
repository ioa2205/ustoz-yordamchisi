import { Module } from '@nestjs/common'
import { PrismaModule } from '../prisma/prisma.module.js'
import { RedisModule } from '../redis/redis.module.js'
import { ObservabilityMetricsService } from './observability-metrics.service.js'

@Module({
  imports: [PrismaModule, RedisModule],
  providers: [ObservabilityMetricsService],
  exports: [ObservabilityMetricsService],
})
export class ObservabilityModule {}
