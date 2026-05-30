import { Body, Controller, HttpCode, HttpStatus, Post, Query, Req } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { Throttle } from '@nestjs/throttler'
import type { FastifyRequest } from 'fastify'
import {
  createLessonPlanRequestSchema,
  lessonChatRequestSchema,
  type CreateLessonPlanRequest,
  type LessonChatRequest,
  type LessonChatResponse,
  type LessonPlanResponse,
} from '@app/zod-schemas/ai'
import { CurrentUser } from '../../common/decorators/current-user.decorator.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../common/types/auth.types.js'
import { AiGenerationProducer } from '../jobs/producers/ai-generation.producer.js'
import { AiGatewayService } from './ai-gateway.service.js'

export interface EnqueuedJobResponse {
  jobId: string
  requestId: string
  status: 'queued'
}

@ApiTags('ai')
@Controller('ai')
export class AiGatewayController {
  constructor(
    private readonly aiGateway: AiGatewayService,
    private readonly producer: AiGenerationProducer,
  ) {}

  /**
   * Default (Phase 6+): enqueues a BullMQ job and returns
   * `{ jobId, requestId, status: 'queued' }` with HTTP 202. The client then
   * polls `GET /api/v1/jobs/:id` — Phase 9 swaps this for a Socket.io stream.
   *
   * Backwards-compat: `?sync=true` keeps Phase 5's synchronous body so callers
   * still on the old contract continue to work. Phase 7 drops sync mode.
   */
  @Post('lesson-plan')
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle({ ai: { limit: 30, ttl: 60_000 } })
  async createLessonPlan(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createLessonPlanRequestSchema)) body: CreateLessonPlanRequest,
    @Req() req: FastifyRequest,
    @Query('sync') sync?: string,
  ): Promise<EnqueuedJobResponse | LessonPlanResponse> {
    if (sync === 'true' || sync === '1') {
      // Sync path returns 200 + the full plan body.
      return this.aiGateway.lessonPlan(user.userId, body, { requestId: req.id })
    }
    const { jobId, requestId } = await this.producer.enqueueLessonPlan({
      userId: user.userId,
      requestId: req.id,
      payload: body,
    })
    // HTTP 202 Accepted. Nest's TransformInterceptor wraps this in `data`.
    return { jobId, requestId, status: 'queued' }
  }

  /**
   * Synchronous grounded Q&A for the LiveClassMode "Ask about this lesson"
   * panel. Cheap, short answers (≤1k tokens) so a blocking call is fine; the
   * chat history is held client-side and replayed on each turn.
   */
  @Post('lesson-chat')
  @HttpCode(HttpStatus.OK)
  @Throttle({ ai: { limit: 30, ttl: 60_000 } })
  lessonChat(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(lessonChatRequestSchema)) body: LessonChatRequest,
    @Req() req: FastifyRequest,
  ): Promise<LessonChatResponse> {
    return this.aiGateway.lessonChat(user.userId, body, { requestId: req.id })
  }
}
