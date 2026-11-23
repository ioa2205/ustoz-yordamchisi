import { Logger } from '@nestjs/common'
import { Processor, WorkerHost } from '@nestjs/bullmq'
import type { Job } from 'bullmq'
import { Locale, Prisma, SummaryAudience } from '@prisma/client'
import type { CreateLessonPlanRequest, LessonPlanResponse } from '@app/zod-schemas/ai'
import { appUrl } from '../../../common/app-url.js'
import { EnvService } from '../../../config/env.service.js'
import { PrismaService } from '../../../prisma/prisma.service.js'
import { TenantContextService } from '../../../prisma/tenant-context.service.js'
import { AiGatewayService } from '../../ai-gateway/ai-gateway.service.js'
import { emitUserRealtimeEvent } from '../../realtime/realtime-events.js'
import { EmailService } from '../../notifications/email/email.service.js'
import { QueueName, type AiGenerationJob } from '../queues.js'

export interface LessonPlanJobResult {
  feature: 'lesson-plan'
  requestId: string
  /** AI service response — the same shape the sync endpoint used to return. */
  response: LessonPlanResponse
  /** Persisted LessonPlan row id, set when the worker wrote a row. */
  lessonPlanId?: string
  /** Set when the worker short-circuited on a duplicate (idempotent retry). */
  idempotent?: boolean
}

const AI_TO_LOCALE: Record<string, Locale> = {
  en: Locale.EN,
  ru: Locale.RU,
  uz: Locale.UZ,
}

@Processor(QueueName.AiGeneration, { concurrency: 4 })
export class AiGenerationProcessor extends WorkerHost {
  private readonly logger = new Logger(AiGenerationProcessor.name)

  constructor(
    private readonly aiGateway: AiGatewayService,
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly tenant: TenantContextService,
    private readonly env: EnvService,
  ) {
    super()
  }

  /**
   * Phase 3: everything this job persists (lesson plans, interventions,
   * learning goals, assignments, summaries) is tenant data, so the whole run
   * executes inside the owning user's scope. The scope is read from the
   * database rather than the payload — see `runForUserId`.
   */
  async process(job: Job<AiGenerationJob>): Promise<LessonPlanJobResult | { feature: AiGenerationJob['feature']; requestId: string; persistedId?: string; queuedOnly?: true; sessionId?: string; audience?: 'teacher' | 'student' }> {
    return this.tenant.runForUserId(job.data.userId, 'job:ai-generation', () =>
      this.run(job),
    )
  }

  private async run(job: Job<AiGenerationJob>): Promise<LessonPlanJobResult | { feature: AiGenerationJob['feature']; requestId: string; persistedId?: string; queuedOnly?: true; sessionId?: string; audience?: 'teacher' | 'student' }> {
    await job.updateProgress(10)
    const { feature, userId, requestId, payload } = job.data

    if (feature === 'summary:teacher' || feature === 'summary:student') {
      const result = await this.generateSessionSummary(
        userId,
        feature === 'summary:teacher' ? 'teacher' : 'student',
        payload as Record<string, unknown>,
        requestId,
        job,
      )
      await job.updateProgress(100)
      return result
    }

    if (feature !== 'lesson-plan') {
      const persistedId = await this.persistAcademicSuggestion(userId, feature, payload as Record<string, unknown>)
      await job.updateProgress(100)
      return persistedId ? { feature, requestId, persistedId } : { feature, requestId, queuedOnly: true }
    }

    // Idempotency: if a prior attempt already persisted a successful event for
    // this requestId, do not re-call the AI. The job result still flows back
    // via job.returnvalue, but we cannot resurrect the original response body
    // here — that's accepted as a side effect of mid-attempt crashes. Callers
    // that need the body should re-enqueue with a fresh requestId.
    const existing = await this.prisma.aiUsageEvent.findUnique({ where: { requestId } })
    if (existing?.success) {
      this.logger.log({ requestId, userId, jobId: job.id }, 'ai_job_idempotent_short_circuit')
      await job.updateProgress(100)
      return {
        feature: 'lesson-plan',
        requestId,
        idempotent: true,
        response: {
          // Synthesise a minimal envelope from the persisted event. The actual
          // generated content is gone — clients should be using Phase 7
          // persistence (LessonPlan rows) by then. For Phase 6 we emit the
          // meta only and an empty data placeholder.
          data: {} as LessonPlanResponse['data'],
          meta: {
            requestId: existing.requestId,
            feature: existing.feature,
            model: existing.model,
            promptVersion: existing.promptVersion ?? '',
            inputTokens: existing.inputTokens,
            outputTokens: existing.outputTokens,
            estimatedCostUsd: existing.estimatedCostUsd.toString(),
            durationMs: existing.durationMs,
            cacheHitRatio: null,
          },
        },
      }
    }

    const reqPayload = payload as CreateLessonPlanRequest
    const response = await this.aiGateway.lessonPlan(userId, reqPayload, { requestId })
    await job.updateProgress(50)
    const lessonPlanId = await this.persistLessonPlan(userId, response, {
      classroomId: reqPayload.classroomId,
      calendarEventId: reqPayload.calendarEventId,
    })
    await job.updateProgress(90)
    await job.updateProgress(100)
    return {
      feature: 'lesson-plan',
      requestId,
      response,
      ...(lessonPlanId !== undefined ? { lessonPlanId } : {}),
    }
  }

  private async persistLessonPlan(
    userId: string,
    response: LessonPlanResponse,
    links?: { classroomId?: string | undefined; calendarEventId?: string | undefined },
  ): Promise<string | undefined> {
    const data = response.data
    // Defensive: an incomplete AI response shouldn't break the job result —
    // we already persisted the usage event in aiGateway.lessonPlan. Log and
    // skip persistence rather than failing the whole job.
    if (!data || !data.title || !data.subject) {
      this.logger.warn({ userId, requestId: response.meta?.requestId }, 'lesson_plan_persist_skipped_incomplete')
      return undefined
    }
    try {
      // Generated lessons intentionally keep reviewedAt = null (unreviewed draft).
      const row = await this.prisma.lessonPlan.create({
        data: {
          ownerId: userId,
          classroomId: links?.classroomId ?? null,
          title: data.title,
          subject: data.subject,
          gradeLevel: data.gradeLevel ?? null,
          durationMinutes: data.durationMinutes ?? null,
          language: AI_TO_LOCALE[data.language] ?? Locale.EN,
          objectives: data.objectives ?? [],
          materials: data.materials ?? [],
          activities: (data.activities ?? []) as Prisma.InputJsonValue,
          homework: data.homework ?? null,
          boardPlan: data.boardPlan ?? null,
          promptVersion: response.meta?.promptVersion ?? '',
          modelUsed: response.meta?.model ?? 'auto',
        },
        select: { id: true },
      })
      if (links?.calendarEventId) {
        await this.prisma.calendarEvent.updateMany({
          where: { id: links.calendarEventId, ownerId: userId },
          data: { lessonPlanId: row.id },
        })
      }
      return row.id
    } catch (err) {
      this.logger.error({ err, userId }, 'lesson_plan_persist_failed')
      return undefined
    }
  }

  private async persistAcademicSuggestion(
    userId: string,
    feature: Exclude<AiGenerationJob['feature'], 'lesson-plan' | 'summary:teacher' | 'summary:student'>,
    payload: Record<string, unknown>,
  ): Promise<string | undefined> {
    if (feature === 'intervention-suggestions') {
      const studentId = typeof payload.studentId === 'string' ? payload.studentId : undefined
      if (!studentId) return undefined
      const enrollment = await this.prisma.enrollment.findFirst({
        where: { studentId, status: 'ACTIVE', classroom: { teacherId: userId, deletedAt: null } },
        include: { student: true, classroom: true },
      })
      if (!enrollment) return undefined
      const row = await this.prisma.intervention.create({
        data: {
          classroomId: enrollment.classroomId,
          studentId,
          type: 'OTHER',
          status: 'SUGGESTED',
          title: `Suggested support for ${enrollment.student.fullName}`,
          description: `Review recent grades, attendance, and missing work in ${enrollment.classroom.subject}.`,
          aiRationale: 'Generated from current classroom risk signals.',
        },
        select: { id: true, classroomId: true },
      })
      const teacher = await this.prisma.user.findUnique({
        where: { id: userId },
        include: { profile: true },
      })
      if (teacher) {
        await this.email.send('intervention-suggested', {
          userId,
          to: teacher.email,
          locale: teacher.profile?.uiLocale.toLowerCase(),
          topic: 'interventions',
          props: {
            studentName: enrollment.student.fullName,
            subject: enrollment.classroom.subject,
            url: appUrl(
              this.env.get('FRONTEND_PUBLIC_URL'),
              `/app/classes/${row.classroomId}/support?plan=${row.id}`,
            ),
          },
        })
      }
      return row.id
    }

    if (feature === 'learning-goal-suggestion') {
      const studentId = typeof payload.studentId === 'string' ? payload.studentId : undefined
      if (!studentId) return undefined
      const enrollment = await this.prisma.enrollment.findFirst({
        where: { studentId, status: 'ACTIVE', classroom: { teacherId: userId, deletedAt: null } },
        include: { classroom: true },
      })
      if (!enrollment) return undefined
      const row = await this.prisma.learningGoal.create({
        data: {
          classroomId: enrollment.classroomId,
          studentId,
          title: `Improve ${enrollment.classroom.subject} consistency`,
          description: 'AI-suggested goal based on recent classroom signals.',
          targetMetric: 'recent_performance',
          targetValue: '80%',
          milestones: [],
        },
        select: { id: true },
      })
      return row.id
    }

    if (feature === 'assignment-suggestion') {
      const classroomId = typeof payload.classroomId === 'string' ? payload.classroomId : undefined
      if (!classroomId) return undefined
      const classroom = await this.prisma.classroom.findFirst({ where: { id: classroomId, teacherId: userId, deletedAt: null } })
      if (!classroom) return undefined
      const row = await this.prisma.assignment.create({
        data: {
          classroomId,
          topicId: typeof payload.topicId === 'string' ? payload.topicId : null,
          title: `AI suggested ${classroom.subject} assignment`,
          description: typeof payload.prompt === 'string' ? payload.prompt : 'Generated assignment draft.',
          type: typeof payload.type === 'string' && ['HOMEWORK', 'CLASSWORK', 'QUIZ', 'TEST', 'PROJECT'].includes(payload.type) ? payload.type as never : 'HOMEWORK',
          maxScore: 100,
        },
        select: { id: true },
      })
      return row.id
    }

    return undefined
  }

  private async generateSessionSummary(
    userId: string,
    audience: 'teacher' | 'student',
    payload: Record<string, unknown>,
    requestId: string,
    job: Job<AiGenerationJob>,
  ): Promise<{ feature: AiGenerationJob['feature']; requestId: string; sessionId: string; audience: 'teacher' | 'student'; persistedId?: string }> {
    const sessionId = typeof payload.sessionId === 'string' ? payload.sessionId : ''
    if (!sessionId) {
      throw new Error('summary job missing sessionId')
    }
    const session = await this.prisma.classSession.findFirst({
      where: { id: sessionId, teacherId: userId },
      include: {
        transcriptChunks: {
          where: { excludedFromSummary: false },
          orderBy: { sequence: 'asc' },
          select: { text: true },
        },
      },
    })
    if (!session) {
      throw new Error('summary session not found')
    }
    await job.updateProgress(35)
    const transcript = session.transcriptChunks.map((chunk) => chunk.text).join('\n')
    const response = await this.aiGateway.sessionSummary(
      userId,
      audience,
      { sessionId, transcript },
      { requestId },
    )
    await job.updateProgress(75)
    const row = await this.prisma.sessionSummary.upsert({
      where: {
        sessionId_audience: {
          sessionId,
          audience: audience === 'teacher' ? SummaryAudience.TEACHER : SummaryAudience.STUDENT,
        },
      },
      create: {
        sessionId,
        audience: audience === 'teacher' ? SummaryAudience.TEACHER : SummaryAudience.STUDENT,
        content: response.content as Prisma.InputJsonValue,
        modelUsed: response.meta.model,
        promptVersion: response.meta.promptVersion,
      },
      update: {
        content: response.content as Prisma.InputJsonValue,
        modelUsed: response.meta.model,
        promptVersion: response.meta.promptVersion,
      },
      select: { id: true },
    })
    emitUserRealtimeEvent({
      userId,
      event: 'summaryReady',
      payload: { sessionId, audience },
    })
    if (audience === 'teacher') {
      const teacher = await this.prisma.user.findUnique({
        where: { id: userId },
        include: { profile: true },
      })
      if (teacher) {
        await this.email.send('summary-ready', {
          userId,
          to: teacher.email,
          locale: teacher.profile?.uiLocale.toLowerCase(),
          topic: 'class-scribe',
          props: {
            sessionTitle: session.title ?? 'Class session',
            url: appUrl(this.env.get('FRONTEND_PUBLIC_URL'), `/app/live/${sessionId}`),
          },
        })
      }
    }
    return {
      feature: `summary:${audience}` as AiGenerationJob['feature'],
      requestId,
      sessionId,
      audience,
      persistedId: row.id,
    }
  }
}
