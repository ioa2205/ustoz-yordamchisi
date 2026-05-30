import { Logger } from '@nestjs/common'
import { Processor, WorkerHost } from '@nestjs/bullmq'
import type { Job } from 'bullmq'
import { QueueName, type RecomputeRiskJob } from '../jobs/queues.js'
import { PrismaService } from '../../prisma/prisma.service.js'
import { RiskScoringService, riskLevelStep } from './risk-scoring.service.js'

@Processor(QueueName.RecomputeRisk, { concurrency: 4 })
export class RecomputeRiskProcessor extends WorkerHost {
  private readonly logger = new Logger(RecomputeRiskProcessor.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly risk: RiskScoringService,
  ) {
    super()
  }

  async process(job: Job<RecomputeRiskJob>): Promise<{ recomputed: number }> {
    await job.updateProgress(5)
    const studentIds = job.data.studentId
      ? [job.data.studentId]
      : (await this.prisma.enrollment.findMany({
          where: { classroomId: job.data.classroomId, status: 'ACTIVE' },
          select: { studentId: true },
        })).map((e) => e.studentId)
    let recomputed = 0
    for (const studentId of studentIds) {
      const result = await this.risk.computeAndPersist(job.data.classroomId, studentId)
      recomputed += 1
      if (result.previousLevel && Math.abs(riskLevelStep(result.level) - riskLevelStep(result.previousLevel)) >= 1) {
        this.logger.log(
          { classroomId: job.data.classroomId, studentId, previousLevel: result.previousLevel, level: result.level },
          'risk-change',
        )
      }
    }
    await job.updateProgress(100)
    return { recomputed }
  }
}
