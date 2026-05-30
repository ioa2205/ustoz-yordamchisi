import { Module } from '@nestjs/common'
import { ClassroomsModule } from '../classrooms/classrooms.module.js'
import { InterventionsController } from './interventions.controller.js'
import { InterventionsService } from './interventions.service.js'
import { RecomputeRiskProcessor } from './recompute-risk.processor.js'
import { RiskScoringService } from './risk-scoring.service.js'

@Module({
  imports: [ClassroomsModule],
  controllers: [InterventionsController],
  providers: [InterventionsService, RiskScoringService, RecomputeRiskProcessor],
  exports: [RiskScoringService],
})
export class InterventionsModule {}
