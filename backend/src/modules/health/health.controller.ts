import { Controller, Get, HttpCode, HttpStatus, Res } from '@nestjs/common'
import type { FastifyReply } from 'fastify'
import { SkipThrottle } from '@nestjs/throttler'
import { ApiOkResponse, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger'
import { Public } from '../../common/decorators/public.decorator.js'
import { DatabaseHealthIndicator } from './indicators/database.indicator.js'
import { RedisHealthIndicator } from './indicators/redis.indicator.js'

const APP_VERSION = process.env.GIT_SHA ?? process.env.npm_package_version ?? 'dev'

interface CheckDetail {
  status: 'up' | 'down'
  latencyMs?: number
  error?: string
}

interface HealthResponse {
  status: 'ok' | 'error'
  checks: Record<string, CheckDetail>
  version: string
  uptimeSeconds: number
}

interface HealthIndicatorLike {
  isHealthy: (key: string) => Promise<Record<string, unknown>>
}

@SkipThrottle()
@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly db: DatabaseHealthIndicator,
    private readonly redis: RedisHealthIndicator,
  ) {}

  @Public()
  @Get('live')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Liveness probe; always returns ok when the process is up.' })
  live(): { status: 'ok' } {
    return { status: 'ok' }
  }

  @Public()
  @Get('ready')
  @ApiOkResponse({ description: 'Readiness probe; 200 only when DB and Redis are up.' })
  @ApiServiceUnavailableResponse({ description: 'A dependency is down.' })
  async ready(@Res({ passthrough: true }) reply: FastifyReply): Promise<HealthResponse> {
    return this.runChecks(reply)
  }

  @Public()
  @Get()
  @ApiOkResponse({ description: 'Full health snapshot; 200 only when DB and Redis are up.' })
  @ApiServiceUnavailableResponse({ description: 'A dependency is down.' })
  async check(@Res({ passthrough: true }) reply: FastifyReply): Promise<HealthResponse> {
    return this.runChecks(reply)
  }

  private async runChecks(reply: FastifyReply): Promise<HealthResponse> {
    const checks: Record<string, CheckDetail> = {}
    const runOne = async (key: string, indicator: HealthIndicatorLike): Promise<void> => {
      try {
        const result = await indicator.isHealthy(key)
        checks[key] = this.normalizeCheck(result[key] as Record<string, unknown>)
      } catch (err) {
        const causes = (err as { causes?: Record<string, unknown> }).causes
        const detail = causes?.[key]
        if (detail && typeof detail === 'object') {
          checks[key] = this.normalizeCheck(detail as Record<string, unknown>)
        } else {
          checks[key] = { status: 'down', error: (err as Error).message }
        }
      }
    }

    await Promise.all([
      runOne('database', this.db as unknown as HealthIndicatorLike),
      runOne('redis', this.redis as unknown as HealthIndicatorLike),
    ])

    const allUp = Object.values(checks).every((c) => c.status === 'up')
    void reply.status(allUp ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE)

    return {
      status: allUp ? 'ok' : 'error',
      checks,
      version: APP_VERSION,
      uptimeSeconds: Math.round(process.uptime()),
    }
  }

  private normalizeCheck(raw: Record<string, unknown>): CheckDetail {
    const detail: CheckDetail = { status: raw.status === 'up' ? 'up' : 'down' }
    if (typeof raw.latencyMs === 'number') detail.latencyMs = raw.latencyMs
    if (typeof raw.error === 'string') detail.error = raw.error
    return detail
  }
}
