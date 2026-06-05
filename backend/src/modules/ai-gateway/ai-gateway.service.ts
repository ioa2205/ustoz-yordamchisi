import { Injectable, Logger } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { ulid } from 'ulid'
import type {
  CreateLessonPlanRequest,
  LessonChatRequest,
  LessonChatResponse,
  LessonPlanResponse,
} from '@app/zod-schemas/ai'
import { EnvService } from '../../config/env.service.js'
import { PrismaService } from '../../prisma/prisma.service.js'
import { AiGatewayClient } from './ai-gateway.client.js'
import { budgetExceededException } from './ai-gateway.errors.js'
import type { AiLessonPlanRequest } from './ai-gateway.types.js'
import { recordAiRequest } from '@app/observability'

const LESSON_PLAN_PATH = '/v1/lesson-plan'
const LESSON_CHAT_PATH = '/v1/chat'
const TRANSCRIPTION_START_PATH = '/v1/transcription/start'
const TRANSCRIPTION_CHUNK_PATH = '/v1/transcription/chunk'
const TRANSCRIPTION_END_PATH = '/v1/transcription/end'
const SUMMARY_PATH = '/v1/summary'

interface CallOptions {
  /** When the controller already has a Fastify request ID, prefer that. */
  requestId?: string
}

@Injectable()
export class AiGatewayService {
  private readonly logger = new Logger(AiGatewayService.name)

  constructor(
    private readonly client: AiGatewayClient,
    private readonly prisma: PrismaService,
    private readonly env: EnvService,
  ) {}

  async lessonPlan(
    userId: string,
    input: CreateLessonPlanRequest,
    options: CallOptions = {},
  ): Promise<LessonPlanResponse> {
    await this.assertWithinBudget(userId)

    const requestId = options.requestId ?? ulid()
    const payload: AiLessonPlanRequest = {
      userId,
      language: input.language,
      input: input.input,
      ...(input.options ? { options: input.options } : {}),
    }
    const startedAt = Date.now()

    try {
      const { body } = await this.client.post<AiLessonPlanRequest, LessonPlanResponse>(
        LESSON_PLAN_PATH,
        payload,
        { requestId },
      )
      await this.recordUsage({
        userId,
        feature: 'lesson_plan',
        meta: body.meta,
        success: true,
        requestId,
        startedAt,
      })
      return body
    } catch (err) {
      await this.recordUsage({
        userId,
        feature: 'lesson_plan',
        success: false,
        requestId,
        startedAt,
        errorCode: extractErrorCode(err),
        model: payload.options?.model ?? 'auto',
      })
      throw err
    }
  }

  async assertUserWithinBudget(userId: string): Promise<void> {
    await this.assertWithinBudget(userId)
  }

  async lessonChat(
    userId: string,
    input: LessonChatRequest,
    options: CallOptions = {},
  ): Promise<LessonChatResponse> {
    await this.assertWithinBudget(userId)
    const requestId = options.requestId ?? ulid()
    const startedAt = Date.now()
    const payload = {
      userId,
      language: input.language,
      question: input.question,
      history: input.history,
      model: input.model,
      ...(input.lessonContext ? { lessonContext: input.lessonContext } : {}),
      ...(input.transcriptContext ? { transcriptContext: input.transcriptContext } : {}),
    }
    try {
      const { body } = await this.client.post<typeof payload, LessonChatResponse>(
        LESSON_CHAT_PATH,
        payload,
        { requestId, timeoutMs: 45_000 },
      )
      await this.recordUsage({
        userId,
        feature: 'lesson_chat',
        meta: body.meta,
        success: true,
        requestId,
        startedAt,
      })
      return body
    } catch (err) {
      await this.recordUsage({
        userId,
        feature: 'lesson_chat',
        success: false,
        requestId,
        startedAt,
        errorCode: extractErrorCode(err),
        model: input.model,
      })
      throw err
    }
  }

  async startTranscription(
    userId: string,
    sessionId: string,
    options: CallOptions = {},
  ): Promise<{ sessionToken: string }> {
    await this.assertWithinBudget(userId)
    const requestId = options.requestId ?? ulid()
    const { body } = await this.client.post<{ sessionId: string; userId: string }, { sessionToken: string }>(
      TRANSCRIPTION_START_PATH,
      { sessionId, userId },
      { requestId, timeoutMs: 15_000 },
    )
    return body
  }

  async transcribeChunk(
    userId: string,
    input: {
      sessionToken: string
      sessionId: string
      sequence: number
      mimeType: string
      base64: string
    },
    options: CallOptions = {},
  ): Promise<{
    text: string
    isFinal: boolean
    startMs: number
    endMs: number
    speakerLabel?: string
  }> {
    const requestId = options.requestId ?? ulid()
    const { body } = await this.client.post<typeof input & { userId: string }, {
      text: string
      isFinal: boolean
      startMs: number
      endMs: number
      speakerLabel?: string
    }>(
      TRANSCRIPTION_CHUNK_PATH,
      { ...input, userId },
      { requestId, timeoutMs: 20_000 },
    )
    return body
  }

  async endTranscription(
    userId: string,
    sessionToken: string,
    sessionId: string,
    options: CallOptions = {},
  ): Promise<void> {
    const requestId = options.requestId ?? ulid()
    await this.client.post<{ userId: string; sessionId: string; sessionToken: string }, { ok: true }>(
      TRANSCRIPTION_END_PATH,
      { userId, sessionId, sessionToken },
      { requestId, timeoutMs: 15_000 },
    )
  }

  async sessionSummary(
    userId: string,
    audience: 'teacher' | 'student',
    input: { sessionId: string; transcript: string },
    options: CallOptions = {},
  ): Promise<{
    content: unknown
    meta: LessonPlanResponse['meta']
  }> {
    await this.assertWithinBudget(userId)
    const requestId = options.requestId ?? ulid()
    const startedAt = Date.now()
    try {
      const { body } = await this.client.post<
        { userId: string; sessionId: string; transcript: string },
        { content: unknown; meta: LessonPlanResponse['meta'] }
      >(`${SUMMARY_PATH}/${audience}`, { userId, ...input }, { requestId, timeoutMs: 60_000 })
      await this.recordUsage({
        userId,
        feature: `summary_${audience}`,
        meta: body.meta,
        success: true,
        requestId,
        startedAt,
      })
      return body
    } catch (err) {
      await this.recordUsage({
        userId,
        feature: `summary_${audience}`,
        success: false,
        requestId,
        startedAt,
        errorCode: extractErrorCode(err),
        model: 'auto',
      })
      throw err
    }
  }

  /**
   * Sum of `estimatedCostUsd` for this user in the rolling 24h window. Used
   * for pre-flight budget gating. Cheap enough to do inline thanks to the
   * `(userId, createdAt)` index on `AiUsageEvent`.
   */
  async sumDailyCostUsd(userId: string): Promise<number> {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000)
    const result = await this.prisma.aiUsageEvent.aggregate({
      where: { userId, createdAt: { gte: since } },
      _sum: { estimatedCostUsd: true },
    })
    const sum = result._sum.estimatedCostUsd
    return sum ? Number(sum.toString()) : 0
  }

  private async assertWithinBudget(userId: string): Promise<void> {
    const budget = this.env.get('AI_DAILY_BUDGET_USD')
    if (budget <= 0) return
    const spent = await this.sumDailyCostUsd(userId)
    if (spent >= budget) {
      throw budgetExceededException(spent, budget)
    }
  }

  private async recordUsage(args: {
    userId: string
    feature: string
    success: boolean
    requestId: string
    startedAt: number
    meta?: LessonPlanResponse['meta']
    errorCode?: string
    model?: string
  }): Promise<void> {
    const durationMs = Date.now() - args.startedAt
    const meta = args.meta
    const data: Prisma.AiUsageEventCreateInput = {
      user: { connect: { id: args.userId } },
      feature: args.feature,
      model: meta?.model ?? args.model ?? 'auto',
      promptVersion: meta?.promptVersion ?? null,
      inputTokens: meta?.inputTokens ?? 0,
      outputTokens: meta?.outputTokens ?? 0,
      estimatedCostUsd: meta?.estimatedCostUsd
        ? new Prisma.Decimal(String(meta.estimatedCostUsd))
        : new Prisma.Decimal(0),
      durationMs: meta?.durationMs ?? durationMs,
      success: args.success,
      errorCode: args.errorCode ?? null,
      requestId: args.requestId,
    }
    recordAiRequest({
      feature: args.feature,
      model: data.model,
      status: args.success ? 'success' : 'error',
      durationMs: data.durationMs,
      inputTokens: data.inputTokens,
      outputTokens: data.outputTokens,
      estimatedCostUsd: Number(data.estimatedCostUsd),
    })
    try {
      await this.prisma.aiUsageEvent.create({ data })
    } catch (err) {
      // Persisting usage must never break the request itself. Surface a warn
      // so observability picks it up but do not rethrow.
      this.logger.warn({ err, userId: args.userId, requestId: args.requestId }, 'usage_persist_failed')
    }
  }
}

function extractErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code: unknown }).code === 'string') {
    return (err as { code: string }).code
  }
  return 'INTERNAL_ERROR'
}
