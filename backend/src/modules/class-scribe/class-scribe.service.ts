import { Injectable, Logger } from '@nestjs/common'
import { ClassSessionStatus, Prisma, SummaryAudience } from '@prisma/client'
import { ulid } from 'ulid'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import type { AuthUser } from '../../common/types/auth.types.js'
import { EnvService } from '../../config/env.service.js'
import { PrismaService } from '../../prisma/prisma.service.js'
import { AiGatewayService } from '../ai-gateway/ai-gateway.service.js'
import { ClassroomsRepository } from '../classrooms/classrooms.repository.js'
import { AiGenerationProducer } from '../jobs/producers/ai-generation.producer.js'
import { FilesService } from '../files/files.service.js'
import { ClassScribeConsentService } from './consent.service.js'
import { ClassScribeRepository } from './class-scribe.repository.js'
import type {
  CreateBookmarkInput,
  CreateConsentsInput,
  CreateSessionInput,
  ListSessionsInput,
  TranscriptQueryInput,
  UpdateSessionInput,
} from './class-scribe.schemas.js'
import { ScribeStorageService } from './scribe-storage.service.js'

export interface AudioChunkInput {
  sessionId: string
  sequence: number
  mimeType: string
  base64: string
}

@Injectable()
export class ClassScribeService {
  private readonly logger = new Logger(ClassScribeService.name)

  constructor(
    private readonly repo: ClassScribeRepository,
    private readonly prisma: PrismaService,
    private readonly env: EnvService,
    private readonly classrooms: ClassroomsRepository,
    private readonly consent: ClassScribeConsentService,
    private readonly ai: AiGatewayService,
    private readonly summaries: AiGenerationProducer,
    private readonly storage: ScribeStorageService,
    private readonly files: FilesService,
  ) {}

  async listSessions(user: AuthUser, query: ListSessionsInput) {
    const rows = await this.prisma.classSession.findMany({
      where: {
        teacherId: user.userId,
        ...(query.classroomId ? { classroomId: query.classroomId } : {}),
      },
      orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      include: {
        classroom: { select: { id: true, name: true, subject: true, gradeLevel: true } },
        _count: { select: { transcriptChunks: true, consents: true, summaries: true } },
      },
    })
    const hasMore = rows.length > query.limit
    const items = (hasMore ? rows.slice(0, query.limit) : rows).map((row) => ({
      ...serializeSession(row),
      counts: row._count,
    }))
    return { items, nextCursor: hasMore ? items.at(-1)?.id ?? null : null }
  }

  async createSession(user: AuthUser, input: CreateSessionInput) {
    const activeVersion = this.consent.getActiveConsentVersion()
    if (input.consentVersion !== activeVersion) {
      throw new BusinessException({
        status: 409,
        code: ErrorCodes.CONFLICT,
        message: 'Class Scribe consent version is stale',
        details: { expected: activeVersion, received: input.consentVersion },
      })
    }
    await this.ai.assertUserWithinBudget(user.userId)
    if (input.classroomId) await this.classrooms.requireClassroom(user, input.classroomId)
    if (input.linkedLessonPlanId) await this.requireLessonPlan(user.userId, input.linkedLessonPlanId)

    const session = await this.prisma.classSession.create({
      data: {
        teacherId: user.userId,
        classroomId: input.classroomId ?? null,
        linkedLessonPlanId: input.linkedLessonPlanId ?? null,
        consentVersion: activeVersion,
        uploadAudioR2Prefix: '',
        startedAt: new Date(),
      },
      select: { id: true },
    })
    const uploadAudioR2Prefix = this.storage.prefix(session.id)
    let token: string | null = null
    try {
      token = (await this.ai.startTranscription(user.userId, session.id)).sessionToken
    } catch (err) {
      if (!this.env.isTest) {
        await this.prisma.classSession.update({
          where: { id: session.id },
          data: { status: ClassSessionStatus.FAILED },
        })
        throw err
      }
      token = `test:${session.id}`
      this.logger.warn({ err, sessionId: session.id }, 'test_transcription_start_fallback')
    }
    await this.prisma.classSession.update({
      where: { id: session.id },
      data: { uploadAudioR2Prefix, transcriptionSessionToken: token },
    })
    return { sessionId: session.id, uploadAudioR2Prefix }
  }

  async getSession(user: AuthUser, sessionId: string) {
    const session = await this.repo.findOwnedSession(user.userId, sessionId)
    if (!session) throw notFound('Class Scribe session not found')
    return serializeSession(session)
  }

  async updateSession(user: AuthUser, sessionId: string, patch: UpdateSessionInput) {
    await this.requireSession(user.userId, sessionId)
    if (patch.linkedLessonPlanId) await this.requireLessonPlan(user.userId, patch.linkedLessonPlanId)
    const data: Prisma.ClassSessionUpdateInput = {}
    if (patch.linkedLessonPlanId !== undefined) data.linkedLessonPlanId = patch.linkedLessonPlanId
    if (patch.title !== undefined) data.title = patch.title
    const row = await this.prisma.classSession.update({
      where: { id: sessionId },
      data,
      include: { classroom: { select: { id: true, name: true, subject: true, gradeLevel: true } } },
    })
    return serializeSession(row)
  }

  async deleteSession(user: AuthUser, sessionId: string): Promise<void> {
    const session = await this.requireSession(user.userId, sessionId)
    const transcriptCount = await this.repo.transcriptCount(session.id)
    if (transcriptCount === 0) {
      await this.prisma.classSession.delete({ where: { id: session.id } })
      return
    }
    if (session.status === ClassSessionStatus.IN_PROGRESS) {
      await this.prisma.classSession.update({
        where: { id: session.id },
        data: { status: ClassSessionStatus.CANCELLED, endedAt: new Date() },
      })
    }
  }

  async createConsents(user: AuthUser, sessionId: string, input: CreateConsentsInput) {
    const session = await this.requireSession(user.userId, sessionId)
    const studentIds = Array.from(new Set(input.studentIds ?? []))
    if (session.classroomId) {
      await Promise.all(
        studentIds.map((studentId) =>
          this.classrooms.requireStudentInClassroom(user, session.classroomId!, studentId),
        ),
      )
    } else {
      await Promise.all(studentIds.map((studentId) => this.classrooms.requireStudent(user, studentId)))
    }

    const activeVersion = this.consent.getActiveConsentVersion()
    const existing = await this.prisma.classSessionConsent.findMany({
      where: { sessionId, revokedAt: null },
      select: { studentId: true },
    })
    const existingKeys = new Set(existing.map((row) => row.studentId ?? 'teacher'))
    const rows: Prisma.ClassSessionConsentCreateManyInput[] = []
    if (!existingKeys.has('teacher')) {
      rows.push({
        sessionId,
        studentId: null,
        consentVersion: activeVersion,
        acceptedAt: new Date(),
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      })
    }
    for (const studentId of studentIds) {
      if (existingKeys.has(studentId)) continue
      rows.push({
        sessionId,
        studentId,
        consentVersion: activeVersion,
        acceptedAt: new Date(),
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      })
    }
    if (rows.length > 0) await this.prisma.classSessionConsent.createMany({ data: rows })
    return this.prisma.classSessionConsent.findMany({
      where: { sessionId },
      orderBy: { acceptedAt: 'asc' },
    })
  }

  async revokeConsent(user: AuthUser, sessionId: string, consentId: string): Promise<void> {
    await this.requireSession(user.userId, sessionId)
    const row = await this.prisma.classSessionConsent.findFirst({
      where: { id: consentId, sessionId },
    })
    if (!row) throw notFound('Consent record not found')
    if (!row.revokedAt) {
      await this.prisma.classSessionConsent.update({
        where: { id: consentId },
        data: { revokedAt: new Date() },
      })
      if (row.studentId) await this.consent.redactChunks(sessionId, row.studentId)
    }
  }

  async createBookmark(user: AuthUser, sessionId: string, input: CreateBookmarkInput) {
    await this.requireSession(user.userId, sessionId)
    const row = await this.prisma.sessionBookmark.create({
      data: {
        sessionId,
        timestampMs: Math.round(input.atSeconds * 1000),
        note: input.note ?? null,
      },
    })
    return serializeBookmark(row)
  }

  async endSession(user: AuthUser, sessionId: string) {
    const session = await this.requireSession(user.userId, sessionId)
    await this.consent.requireConsent(session.id)
    if (session.status !== ClassSessionStatus.IN_PROGRESS) {
      return { sessionId: session.id, endedAt: session.endedAt?.toISOString() ?? null, jobs: [] }
    }

    const chunks = await this.prisma.transcriptChunk.findMany({
      where: { sessionId: session.id, audioFileKey: { not: null } },
      orderBy: { sequence: 'asc' },
      select: { audioFileKey: true },
    })
    const audioKeys = chunks.map((chunk) => chunk.audioFileKey).filter((key): key is string => Boolean(key))
    const audioFileKey = audioKeys.length > 0 ? await this.storage.assembleWebm(session.id, audioKeys) : null
    const endedAt = new Date()
    const durationSec = Math.max(0, Math.round((endedAt.getTime() - session.startedAt.getTime()) / 1000))
    await this.prisma.classSession.update({
      where: { id: session.id },
      data: {
        endedAt,
        durationSec,
        audioFileKey,
        status: ClassSessionStatus.COMPLETED,
      },
    })
    if (session.transcriptionSessionToken) {
      try {
        await this.ai.endTranscription(user.userId, session.transcriptionSessionToken, session.id)
      } catch (err) {
        this.logger.warn({ err, sessionId: session.id }, 'transcription_end_failed')
      }
    }
    const teacher = await this.summaries.enqueueSessionSummary({
      userId: user.userId,
      sessionId: session.id,
      audience: 'teacher',
      requestId: `${ulid()}-summary-teacher`,
    })
    const student = await this.summaries.enqueueSessionSummary({
      userId: user.userId,
      sessionId: session.id,
      audience: 'student',
      requestId: `${ulid()}-summary-student`,
    })
    return {
      sessionId: session.id,
      endedAt: endedAt.toISOString(),
      jobs: [
        { audience: 'teacher', ...teacher },
        { audience: 'student', ...student },
      ],
    }
  }

  async listTranscript(user: AuthUser, sessionId: string, query: TranscriptQueryInput) {
    await this.requireSession(user.userId, sessionId)
    const rows = await this.prisma.transcriptChunk.findMany({
      where: {
        sessionId,
        ...(query.since !== undefined ? { sequence: { gt: query.since } } : {}),
      },
      orderBy: { sequence: 'asc' },
      take: query.limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
    })
    const hasMore = rows.length > query.limit
    const items = (hasMore ? rows.slice(0, query.limit) : rows).map(serializeTranscript)
    return { items, nextCursor: hasMore ? items.at(-1)?.id ?? null : null }
  }

  async getSummaries(user: AuthUser, sessionId: string) {
    await this.requireSession(user.userId, sessionId)
    const rows = await this.prisma.sessionSummary.findMany({ where: { sessionId } })
    const teacher = rows.find((row) => row.audience === SummaryAudience.TEACHER)
    const student = rows.find((row) => row.audience === SummaryAudience.STUDENT)
    if (!teacher || !student) throw notFound('Session summaries are not ready')
    return {
      teacher: serializeSummary(teacher),
      student: serializeSummary(student),
    }
  }

  async getAudioUrl(user: AuthUser, sessionId: string) {
    const session = await this.requireSession(user.userId, sessionId)
    if (!session.endedAt || !session.audioFileKey) throw notFound('Session audio is not ready')
    const signed = await this.files.getDownloadUrl(user, session.audioFileKey)
    return { url: signed.url, expiresInSeconds: 300, expiresAt: signed.expiresAt }
  }

  async handleAudioChunk(user: AuthUser, input: AudioChunkInput) {
    const session = await this.requireSession(user.userId, input.sessionId)
    await this.consent.requireConsent(session.id)
    if (session.status !== ClassSessionStatus.IN_PROGRESS) {
      throw new BusinessException({
        status: 409,
        code: ErrorCodes.CONFLICT,
        message: 'Class Scribe session is not in progress',
      })
    }
    if (!Number.isInteger(input.sequence) || input.sequence < 0) {
      throw validation('sequence must be a non-negative integer')
    }
    const audio = Buffer.from(input.base64, 'base64')
    if (audio.byteLength > 64 * 1024) {
      throw new BusinessException({
        status: 413,
        code: ErrorCodes.PAYLOAD_TOO_LARGE,
        message: 'Audio chunk exceeds 64 KB',
      })
    }
    if (input.sequence % 60 === 0) await this.ai.assertUserWithinBudget(user.userId)

    const audioFileKey = this.storage.chunkKey(session.id, input.sequence, input.mimeType)
    await this.storage.putObject(audioFileKey, audio)
    const aiResult = await this.ai.transcribeChunk(user.userId, {
      sessionId: session.id,
      sessionToken: session.transcriptionSessionToken ?? session.id,
      sequence: input.sequence,
      mimeType: input.mimeType,
      base64: input.base64,
    })
    const row = await this.prisma.transcriptChunk.upsert({
      where: { sessionId_sequence: { sessionId: session.id, sequence: input.sequence } },
      create: {
        sessionId: session.id,
        sequence: input.sequence,
        startMs: aiResult.startMs,
        endMs: aiResult.endMs,
        speakerLabel: aiResult.speakerLabel ?? 'unknown',
        text: aiResult.text,
        isFinal: aiResult.isFinal,
        audioFileKey,
      },
      update: {
        startMs: aiResult.startMs,
        endMs: aiResult.endMs,
        speakerLabel: aiResult.speakerLabel ?? 'unknown',
        text: aiResult.text,
        isFinal: aiResult.isFinal,
        audioFileKey,
      },
    })
    return serializeTranscript(row)
  }

  private async requireSession(teacherId: string, sessionId: string) {
    const session = await this.repo.findOwnedSessionLean(teacherId, sessionId)
    if (!session) throw notFound('Class Scribe session not found')
    return session
  }

  private async requireLessonPlan(ownerId: string, lessonPlanId: string): Promise<void> {
    const row = await this.prisma.lessonPlan.findFirst({
      where: { id: lessonPlanId, ownerId, deletedAt: null },
      select: { id: true },
    })
    if (!row) throw notFound('Lesson plan not found')
  }
}

function notFound(message: string): BusinessException {
  return new BusinessException({ status: 404, code: ErrorCodes.NOT_FOUND, message })
}

function validation(message: string): BusinessException {
  return new BusinessException({ status: 400, code: ErrorCodes.VALIDATION_ERROR, message })
}

function serializeSession(row: {
  id: string
  teacherId: string
  classroomId: string | null
  linkedLessonPlanId: string | null
  title?: string | null
  consentVersion: string
  uploadAudioR2Prefix: string
  startedAt: Date
  endedAt: Date | null
  durationSec: number | null
  audioFileKey: string | null
  status: ClassSessionStatus
  createdAt: Date
  updatedAt: Date
  classroom?: unknown
  consents?: unknown
  bookmarks?: unknown
  summaries?: unknown
}) {
  return {
    id: row.id,
    teacherId: row.teacherId,
    classroomId: row.classroomId,
    linkedLessonPlanId: row.linkedLessonPlanId,
    title: row.title ?? null,
    consentVersion: row.consentVersion,
    uploadAudioR2Prefix: row.uploadAudioR2Prefix,
    startedAt: row.startedAt.toISOString(),
    endedAt: row.endedAt?.toISOString() ?? null,
    durationSec: row.durationSec,
    audioFileKey: row.audioFileKey,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    ...(row.classroom !== undefined ? { classroom: row.classroom } : {}),
    ...(row.consents !== undefined ? { consents: row.consents } : {}),
    ...(row.bookmarks !== undefined ? { bookmarks: row.bookmarks } : {}),
    ...(row.summaries !== undefined ? { summaries: row.summaries } : {}),
  }
}

function serializeBookmark(row: { id: string; sessionId: string; timestampMs: number; note: string | null; createdAt: Date }) {
  return {
    id: row.id,
    sessionId: row.sessionId,
    atSeconds: row.timestampMs / 1000,
    note: row.note,
    createdAt: row.createdAt.toISOString(),
  }
}

function serializeTranscript(row: {
  id: string
  sessionId: string
  sequence: number
  startMs: number
  endMs: number
  speakerLabel: string | null
  text: string
  isFinal: boolean
  audioFileKey: string | null
  needsRedaction: boolean
  excludedFromSummary: boolean
  createdAt: Date
  updatedAt: Date
}) {
  return {
    id: row.id,
    sessionId: row.sessionId,
    sequence: row.sequence,
    startMs: row.startMs,
    endMs: row.endMs,
    speakerLabel: row.speakerLabel ?? 'unknown',
    text: row.text,
    isFinal: row.isFinal,
    audioFileKey: row.audioFileKey,
    needsRedaction: row.needsRedaction,
    excludedFromSummary: row.excludedFromSummary,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

function serializeSummary(row: {
  id: string
  sessionId: string
  audience: SummaryAudience
  content: Prisma.JsonValue
  modelUsed: string
  promptVersion: string
  createdAt: Date
}) {
  return {
    id: row.id,
    sessionId: row.sessionId,
    audience: row.audience.toLowerCase(),
    content: row.content,
    modelUsed: row.modelUsed,
    promptVersion: row.promptVersion,
    createdAt: row.createdAt.toISOString(),
  }
}
