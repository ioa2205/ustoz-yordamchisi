import { Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import type {
  BulkStudentsInput,
  CommunicationLogInput,
  CreateStudentInput,
  LearningGoalInput,
  StudentListQuery,
  StudentNoteInput,
  UpdateCommunicationLogInput,
  UpdateLearningGoalInput,
  UpdateStudentInput,
  UpdateStudentNoteInput,
} from '@app/zod-schemas/academic'
import type { AuthUser } from '../../common/types/auth.types.js'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import { AiGenerationProducer } from '../jobs/producers/ai-generation.producer.js'
import { ClassroomsRepository, nullableDate } from '../classrooms/classrooms.repository.js'
import { serializeStudent } from '../classrooms/classrooms.service.js'
import { StudentsRepository } from './students.repository.js'

@Injectable()
export class StudentsService {
  constructor(
    private readonly students: StudentsRepository,
    private readonly classrooms: ClassroomsRepository,
    private readonly ai: AiGenerationProducer,
  ) {}

  async list(user: AuthUser, q: StudentListQuery) {
    if (q.classroomId) await this.classrooms.requireClassroom(user, q.classroomId)
    const acrossOwners = this.classrooms.canReadAcrossOwners(user)
    const rows = await this.students.prisma.student.findMany({
      where: {
        deletedAt: null,
        ...(acrossOwners ? {} : { createdById: user.userId }),
        ...(q.classroomId ? { enrollments: { some: { classroomId: q.classroomId, status: 'ACTIVE' } } } : {}),
        ...(q.q
          ? {
              OR: [
                { fullName: { contains: q.q, mode: 'insensitive' } },
                { email: { contains: q.q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ fullName: 'asc' }, { id: 'asc' }],
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
      // The classes each student is in, so two children with the same name
      // can be told apart in a list (and a search hit can open the right class).
      include: {
        enrollments: {
          where: {
            status: 'ACTIVE',
            classroom: { deletedAt: null, archivedAt: null, ...(acrossOwners ? {} : { teacherId: user.userId }) },
          },
          orderBy: { enrolledAt: 'asc' },
          select: { classroom: { select: { id: true, name: true } } },
        },
      },
    })
    const data = rows.slice(0, q.limit).map((row) => ({
      ...serializeStudent(row),
      classrooms: row.enrollments.map((enrollment) => enrollment.classroom),
    }))
    return { data, pageInfo: { nextCursor: rows.length > q.limit ? data.at(-1)?.id ?? null : null } }
  }

  async create(user: AuthUser, input: CreateStudentInput) {
    if (input.classroomId) await this.classrooms.requireClassroom(user, input.classroomId)
    const row = await this.students.prisma.$transaction(async (tx) => {
      const student = await tx.student.create({ data: studentCreateData(user.userId, input) })
      if (input.classroomId) {
        await tx.enrollment.create({ data: { classroomId: input.classroomId, studentId: student.id } })
      }
      return student
    })
    return serializeStudent(row)
  }

  async get(user: AuthUser, id: string) {
    const row = await this.classrooms.requireStudent(user, id)
    return serializeStudent(row)
  }

  async update(user: AuthUser, id: string, input: UpdateStudentInput) {
    await this.classrooms.requireStudent(user, id)
    const row = await this.students.prisma.student.update({ where: { id }, data: studentUpdateData(input) })
    return serializeStudent(row)
  }

  async softDelete(user: AuthUser, id: string): Promise<void> {
    await this.classrooms.requireStudent(user, id)
    const now = new Date()
    await this.students.prisma.$transaction(async (tx) => {
      await tx.student.update({ where: { id }, data: { deletedAt: now, isActive: false } })
      await tx.enrollment.updateMany({ where: { studentId: id }, data: { status: 'DROPPED', droppedAt: now } })
    })
  }

  async bulk(user: AuthUser, input: BulkStudentsInput) {
    await this.classrooms.requireClassroom(user, input.classroomId)
    const ok: unknown[] = []
    const failed: unknown[] = []
    for (const row of input.students) {
      try {
        const created = await this.students.prisma.$transaction(async (tx) => {
          const student = await tx.student.create({ data: studentCreateData(user.userId, row) })
          await tx.enrollment.create({ data: { classroomId: input.classroomId, studentId: student.id } })
          return student
        })
        ok.push(serializeStudent(created))
      } catch (err) {
        failed.push({ input: row, error: err instanceof Error ? err.message : String(err) })
      }
    }
    return { ok, failed }
  }

  async importCsv(user: AuthUser, classroomId?: string) {
    if (classroomId) await this.classrooms.requireClassroom(user, classroomId)
    const { jobId, requestId } = await this.ai.enqueueGeneric({
      userId: user.userId,
      feature: 'student-import',
      payload: { classroomId: classroomId ?? null },
    })
    return { jobId, requestId, status: 'queued' as const }
  }

  async standards(user: AuthUser, studentId: string) {
    await this.classrooms.requireStudent(user, studentId)
    const rows = await this.students.prisma.standardMastery.findMany({
      where: { studentId },
      include: { standard: true },
      orderBy: { updatedAt: 'desc' },
    })
    return {
      studentId,
      standards: rows.map((r) => ({
        id: r.id,
        standardId: r.standardId,
        code: r.standard.code,
        title: r.standard.title,
        description: r.standard.description,
        level: r.level,
        updatedAt: r.updatedAt.toISOString(),
      })),
    }
  }

  async createNote(user: AuthUser, input: StudentNoteInput) {
    await this.classrooms.requireStudentInClassroom(user, input.classroomId, input.studentId)
    const row = await this.students.prisma.studentNote.create({ data: input })
    return serializeNote(row)
  }

  async updateNote(user: AuthUser, id: string, input: UpdateStudentNoteInput) {
    const current = await this.noteOwned(user, id)
    const data: Prisma.StudentNoteUpdateInput = {}
    if (input.category !== undefined) data.category = input.category
    if (input.body !== undefined) data.body = input.body
    if (input.isPrivate !== undefined) data.isPrivate = input.isPrivate
    const row = await this.students.prisma.studentNote.update({ where: { id }, data })
    return serializeNote({ ...row, classroomId: current.classroomId, studentId: current.studentId })
  }

  async deleteNote(user: AuthUser, id: string): Promise<void> {
    await this.noteOwned(user, id)
    await this.students.prisma.studentNote.delete({ where: { id } })
  }

  async listNotes(user: AuthUser, classroomId: string, studentId: string) {
    await this.classrooms.requireStudentInClassroom(user, classroomId, studentId)
    const rows = await this.students.prisma.studentNote.findMany({
      where: { classroomId, studentId },
      orderBy: { createdAt: 'desc' },
    })
    return rows.map(serializeNote)
  }

  async createCommunication(user: AuthUser, input: CommunicationLogInput) {
    await this.classrooms.requireStudent(user, input.studentId)
    if (input.classroomId) await this.classrooms.requireStudentInClassroom(user, input.classroomId, input.studentId)
    const row = await this.students.prisma.communicationLog.create({
      data: {
        classroomId: input.classroomId ?? null,
        studentId: input.studentId,
        channel: input.channel,
        subject: input.subject ?? null,
        body: input.body,
        actionItems: input.actionItems as Prisma.InputJsonValue,
        occurredAt: input.occurredAt ? new Date(input.occurredAt) : new Date(),
      },
    })
    return serializeCommunication(row)
  }

  async listCommunication(user: AuthUser, studentId: string) {
    await this.classrooms.requireStudent(user, studentId)
    const rows = await this.students.prisma.communicationLog.findMany({
      where: { studentId },
      orderBy: { occurredAt: 'desc' },
    })
    return rows.map(serializeCommunication)
  }

  async updateCommunication(user: AuthUser, id: string, input: UpdateCommunicationLogInput) {
    const current = await this.communicationOwned(user, id)
    if (input.classroomId) await this.classrooms.requireStudentInClassroom(user, input.classroomId, current.studentId)
    const row = await this.students.prisma.communicationLog.update({
      where: { id },
      data: {
        ...(input.classroomId !== undefined ? { classroomId: input.classroomId } : {}),
        ...(input.channel !== undefined ? { channel: input.channel } : {}),
        ...(input.subject !== undefined ? { subject: input.subject } : {}),
        ...(input.body !== undefined ? { body: input.body } : {}),
        ...(input.actionItems !== undefined ? { actionItems: input.actionItems as Prisma.InputJsonValue } : {}),
        ...(input.occurredAt !== undefined ? { occurredAt: new Date(input.occurredAt) } : {}),
      },
    })
    return serializeCommunication(row)
  }

  async deleteCommunication(user: AuthUser, id: string): Promise<void> {
    await this.communicationOwned(user, id)
    await this.students.prisma.communicationLog.delete({ where: { id } })
  }

  async listGoals(user: AuthUser, studentId: string) {
    await this.classrooms.requireStudent(user, studentId)
    const rows = await this.students.prisma.learningGoal.findMany({ where: { studentId }, orderBy: { createdAt: 'desc' } })
    return rows.map(serializeGoal)
  }

  async createGoal(user: AuthUser, studentId: string, input: LearningGoalInput) {
    await this.classrooms.requireStudentInClassroom(user, input.classroomId, studentId)
    const row = await this.students.prisma.learningGoal.create({
      data: {
        classroomId: input.classroomId,
        studentId,
        title: input.title,
        description: input.description ?? null,
        targetMetric: input.targetMetric ?? null,
        targetValue: input.targetValue ?? null,
        progressPercentage: input.progressPercentage,
        status: input.status,
        milestones: input.milestones as Prisma.InputJsonValue,
        dueAt: input.dueAt ? new Date(input.dueAt) : null,
      },
    })
    return serializeGoal(row)
  }

  async updateGoal(user: AuthUser, id: string, input: UpdateLearningGoalInput) {
    await this.goalOwned(user, id)
    const row = await this.students.prisma.learningGoal.update({
      where: { id },
      data: {
        ...(input.classroomId !== undefined ? { classroomId: input.classroomId } : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.targetMetric !== undefined ? { targetMetric: input.targetMetric } : {}),
        ...(input.targetValue !== undefined ? { targetValue: input.targetValue } : {}),
        ...(input.progressPercentage !== undefined ? { progressPercentage: input.progressPercentage } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.milestones !== undefined ? { milestones: input.milestones as Prisma.InputJsonValue } : {}),
        ...(input.dueAt !== undefined ? { dueAt: input.dueAt ? new Date(input.dueAt) : null } : {}),
      },
    })
    return serializeGoal(row)
  }

  async deleteGoal(user: AuthUser, id: string): Promise<void> {
    await this.goalOwned(user, id)
    await this.students.prisma.learningGoal.delete({ where: { id } })
  }

  async suggestGoal(user: AuthUser, studentId: string) {
    await this.classrooms.requireStudent(user, studentId)
    const { jobId, requestId } = await this.ai.enqueueGeneric({
      userId: user.userId,
      feature: 'learning-goal-suggestion',
      payload: { studentId },
    })
    return { jobId, requestId, status: 'queued' as const }
  }

  private async noteOwned(user: AuthUser, id: string) {
    const row = await this.students.prisma.studentNote.findUnique({ where: { id } })
    if (!row) throw notFound('Student note not found')
    await this.classrooms.requireStudentInClassroom(user, row.classroomId, row.studentId)
    return row
  }

  private async communicationOwned(user: AuthUser, id: string) {
    const row = await this.students.prisma.communicationLog.findUnique({ where: { id } })
    if (!row) throw notFound('Communication log not found')
    await this.classrooms.requireStudent(user, row.studentId)
    if (row.classroomId) await this.classrooms.requireStudentInClassroom(user, row.classroomId, row.studentId)
    return row
  }

  private async goalOwned(user: AuthUser, id: string) {
    const row = await this.students.prisma.learningGoal.findUnique({ where: { id } })
    if (!row) throw notFound('Learning goal not found')
    await this.classrooms.requireStudentInClassroom(user, row.classroomId, row.studentId)
    return row
  }
}

function studentCreateData(userId: string, input: Omit<CreateStudentInput, 'classroomId'>): Prisma.StudentUncheckedCreateInput {
  return {
    createdById: userId,
    fullName: input.fullName,
    email: input.email ?? null,
    phoneE164: input.phoneE164 ?? null,
    parentEmail: input.parentEmail ?? null,
    parentPhoneE164: input.parentPhoneE164 ?? null,
    avatarUrl: input.avatarUrl ?? null,
    externalId: input.externalId ?? null,
    externalSource: input.externalSource ?? null,
  }
}

function studentUpdateData(input: UpdateStudentInput): Prisma.StudentUpdateInput {
  const data: Prisma.StudentUpdateInput = {}
  if (input.fullName !== undefined) data.fullName = input.fullName
  if (input.email !== undefined) data.email = input.email
  if (input.phoneE164 !== undefined) data.phoneE164 = input.phoneE164
  if (input.parentEmail !== undefined) data.parentEmail = input.parentEmail
  if (input.parentPhoneE164 !== undefined) data.parentPhoneE164 = input.parentPhoneE164
  if (input.avatarUrl !== undefined) data.avatarUrl = input.avatarUrl
  if (input.externalId !== undefined) data.externalId = input.externalId
  if (input.externalSource !== undefined) data.externalSource = input.externalSource
  if (input.isActive !== undefined) data.isActive = input.isActive
  return data
}

function serializeNote(n: { id: string; classroomId: string; studentId: string; category: unknown; body: string; isPrivate: boolean; createdAt: Date; updatedAt: Date }) {
  return { ...n, createdAt: n.createdAt.toISOString(), updatedAt: n.updatedAt.toISOString() }
}

function serializeCommunication(c: { id: string; classroomId: string | null; studentId: string; channel: unknown; subject: string | null; body: string; actionItems: unknown; occurredAt: Date; createdAt: Date }) {
  return { ...c, occurredAt: c.occurredAt.toISOString(), createdAt: c.createdAt.toISOString() }
}

function serializeGoal(g: { id: string; classroomId: string; studentId: string; title: string; description: string | null; targetMetric: string | null; targetValue: string | null; progressPercentage: number; status: unknown; milestones: unknown; dueAt: Date | null; createdAt: Date; updatedAt: Date }) {
  return { ...g, dueAt: nullableDate(g.dueAt), createdAt: g.createdAt.toISOString(), updatedAt: g.updatedAt.toISOString() }
}

function notFound(message: string): never {
  throw new BusinessException({ status: 404, code: ErrorCodes.NOT_FOUND, message })
}
