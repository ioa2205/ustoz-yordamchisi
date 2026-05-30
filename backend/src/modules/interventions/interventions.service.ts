import { Injectable } from '@nestjs/common'
import type {
  CreateInterventionInput,
  InterventionNoteInput,
  RiskScoresQuery,
  UpdateInterventionInput,
} from '@app/zod-schemas/academic'
import type { AuthUser } from '../../common/types/auth.types.js'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import { ClassroomsRepository } from '../classrooms/classrooms.repository.js'
import { serializeRiskScore } from '../classrooms/classrooms.service.js'
import { AiGenerationProducer } from '../jobs/producers/ai-generation.producer.js'

@Injectable()
export class InterventionsService {
  constructor(
    private readonly classrooms: ClassroomsRepository,
    private readonly ai: AiGenerationProducer,
  ) {}

  async riskScores(user: AuthUser, classroomId: string, q: RiskScoresQuery) {
    await this.classrooms.requireClassroom(user, classroomId)
    const rows = await this.classrooms.prisma.riskScore.findMany({
      where: { classroomId, ...(q.level ? { level: q.level } : {}) },
      orderBy: [{ computedAt: 'desc' }, { id: 'desc' }],
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
      include: { student: { select: { fullName: true } } },
    })
    const data = rows.slice(0, q.limit).map(serializeRiskScore)
    return { data, pageInfo: { nextCursor: rows.length > q.limit ? data.at(-1)?.id ?? null : null } }
  }

  async list(user: AuthUser, classroomId: string) {
    await this.classrooms.requireClassroom(user, classroomId)
    const rows = await this.classrooms.prisma.intervention.findMany({
      where: { classroomId },
      orderBy: { createdAt: 'desc' },
      include: { student: { select: { fullName: true } }, notes: { orderBy: { createdAt: 'desc' } } },
    })
    return rows.map(serializeIntervention)
  }

  async create(user: AuthUser, classroomId: string, input: CreateInterventionInput) {
    await this.classrooms.requireStudentInClassroom(user, classroomId, input.studentId)
    const row = await this.classrooms.prisma.intervention.create({
      data: {
        classroomId,
        studentId: input.studentId,
        type: input.type,
        title: input.title,
        description: input.description ?? null,
        aiRationale: input.aiRationale ?? null,
        status: input.status,
        effectivenessRating: input.effectivenessRating ?? null,
      },
      include: { student: { select: { fullName: true } }, notes: true },
    })
    return serializeIntervention(row)
  }

  async get(user: AuthUser, id: string) {
    const row = await this.interventionOwned(user, id)
    return serializeIntervention(row)
  }

  async update(user: AuthUser, id: string, input: UpdateInterventionInput) {
    const existing = await this.interventionOwned(user, id)
    const row = await this.classrooms.prisma.intervention.update({
      where: { id },
      data: {
        ...(input.type !== undefined ? { type: input.type } : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.aiRationale !== undefined ? { aiRationale: input.aiRationale } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.effectivenessRating !== undefined ? { effectivenessRating: input.effectivenessRating } : {}),
      },
      include: { student: { select: { fullName: true } }, notes: true },
    })
    return serializeIntervention({ ...row, student: existing.student })
  }

  async delete(user: AuthUser, id: string): Promise<void> {
    await this.interventionOwned(user, id)
    await this.classrooms.prisma.intervention.delete({ where: { id } })
  }

  async transition(user: AuthUser, id: string, action: 'start' | 'complete' | 'dismiss') {
    await this.interventionOwned(user, id)
    const now = new Date()
    const data =
      action === 'start'
        ? { status: 'IN_PROGRESS' as const, startedAt: now }
        : action === 'complete'
          ? { status: 'COMPLETED' as const, completedAt: now }
          : { status: 'CANCELLED' as const, completedAt: now }
    const row = await this.classrooms.prisma.intervention.update({
      where: { id },
      data,
      include: { student: { select: { fullName: true } }, notes: true },
    })
    return serializeIntervention(row)
  }

  async addNote(user: AuthUser, id: string, input: InterventionNoteInput) {
    await this.interventionOwned(user, id)
    const row = await this.classrooms.prisma.interventionNote.create({
      data: { interventionId: id, authorId: user.userId, body: input.body },
    })
    return {
      id: row.id,
      interventionId: row.interventionId,
      authorId: row.authorId,
      body: row.body,
      createdAt: row.createdAt.toISOString(),
    }
  }

  async suggest(user: AuthUser, studentId: string) {
    await this.classrooms.requireStudent(user, studentId)
    const { jobId, requestId } = await this.ai.enqueueGeneric({
      userId: user.userId,
      feature: 'intervention-suggestions',
      payload: { studentId },
    })
    return { jobId, requestId, status: 'queued' as const }
  }

  private async interventionOwned(user: AuthUser, id: string) {
    const row = await this.classrooms.prisma.intervention.findUnique({
      where: { id },
      include: { student: { select: { fullName: true } }, notes: { orderBy: { createdAt: 'desc' } } },
    })
    if (!row) throw new BusinessException({ status: 404, code: ErrorCodes.NOT_FOUND, message: 'Intervention not found' })
    await this.classrooms.requireStudentInClassroom(user, row.classroomId, row.studentId)
    return row
  }
}

function serializeIntervention(i: { id: string; classroomId: string; studentId: string; type: unknown; status: unknown; title: string; description: string | null; aiRationale: string | null; effectivenessRating: number | null; startedAt: Date | null; completedAt: Date | null; createdAt: Date; updatedAt: Date; student?: { fullName: string }; notes?: { id: string; body: string; authorId: string | null; createdAt: Date }[] }) {
  return {
    id: i.id,
    classroomId: i.classroomId,
    studentId: i.studentId,
    studentName: i.student?.fullName,
    type: i.type,
    status: i.status,
    title: i.title,
    description: i.description,
    aiRationale: i.aiRationale,
    effectivenessRating: i.effectivenessRating,
    startedAt: i.startedAt?.toISOString() ?? null,
    completedAt: i.completedAt?.toISOString() ?? null,
    createdAt: i.createdAt.toISOString(),
    updatedAt: i.updatedAt.toISOString(),
    notes: i.notes?.map((n) => ({ ...n, createdAt: n.createdAt.toISOString() })) ?? [],
  }
}
