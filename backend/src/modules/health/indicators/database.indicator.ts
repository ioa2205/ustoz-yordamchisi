import { Injectable } from '@nestjs/common'
import { HealthCheckError, HealthIndicator, type HealthIndicatorResult } from '@nestjs/terminus'
import { PrismaService } from '../../../prisma/prisma.service.js'

@Injectable()
export class DatabaseHealthIndicator extends HealthIndicator {
  constructor(private readonly prisma: PrismaService) {
    super()
  }

  async isHealthy(key = 'database'): Promise<HealthIndicatorResult> {
    const start = process.hrtime.bigint()
    try {
      await this.prisma.$queryRaw`SELECT 1`
      const latencyMs = Number(process.hrtime.bigint() - start) / 1_000_000
      return this.getStatus(key, true, { latencyMs: Math.round(latencyMs * 100) / 100 })
    } catch (err) {
      const latencyMs = Number(process.hrtime.bigint() - start) / 1_000_000
      throw new HealthCheckError(
        'Database check failed',
        this.getStatus(key, false, {
          latencyMs: Math.round(latencyMs * 100) / 100,
          error: (err as Error).message,
        }),
      )
    }
  }
}
