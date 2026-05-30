import { Injectable } from '@nestjs/common'
import type { BulkGradesInput, GradebookQuery, UpdateGradeInput, UpsertGradeInput } from '@app/zod-schemas/academic'
import type { AuthUser } from '../../common/types/auth.types.js'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import { ClassroomsRepository } from '../classrooms/classrooms.repository.js'
import { serializeAssignment, serializeStudent } from '../classrooms/classrooms.service.js'
import { RecomputeRiskProducer } from '../jobs/producers/recompute-risk.producer.js'

@Injectable()
export class GradesService {
  constructor(
    private readonly classrooms: ClassroomsRepository,
    private readonly risk: RecomputeRiskProducer,
  ) {}

  async gradebook(user: AuthUser, classroomId: string, q: GradebookQuery) {
    await this.classrooms.requireClassroom(user, classroomId)
    const students = await this.classrooms.prisma.student.findMany({
      where: {
        deletedAt: null,
        enrollments: { some: { classroomId, status: 'ACTIVE' } },
        ...(q.studentId ? { id: q.studentId } : {}),
      },
      orderBy: [{ fullName: 'asc' }, { id: 'asc' }],
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
    })
    const pageStudents = students.slice(0, q.limit)
    const assignments = await this.classrooms.prisma.assignment.findMany({
      where: { classroomId, ...(q.assignmentId ? { id: q.assignmentId } : {}) },
      orderBy: [{ assignedAt: 'desc' }, { id: 'desc' }],
    })
    const grades = await this.classrooms.prisma.grade.findMany({
      where: {
        studentId: { in: pageStudents.map((s) => s.id) },
        assignmentId: { in: assignments.map((a) => a.id) },
      },
    })
    return {
      students: pageStudents.map(serializeStudent),
      assignments: assignments.map(serializeAssignment),
      grades: grades.map(serializeGrade),
      pageInfo: { nextCursor: students.length > q.limit ? pageStudents.at(-1)?.id ?? null : null },
    }
  }

  async upsert(user: AuthUser, input: UpsertGradeInput) {
    const assignment = await this.assignmentForGrade(user, input.assignmentId, input.studentId)
    assertScore(input.score, assignment.maxScore)
    const existing = await this.classrooms.prisma.grade.findUnique({
      where: { studentId_assignmentId: { studentId: input.studentId, assignmentId: input.assignmentId } },
    })
    const row = await this.classrooms.prisma.$transaction(async (tx) => {
      if (existing) {
        const updated = await tx.grade.update({
          where: { id: existing.id },
          data: { score: input.score, feedback: input.feedback ?? null },
        })
        await tx.gradeChangeLog.create({
          data: {
            gradeId: existing.id,
            changedBy: user.userId,
            oldScore: existing.score,
            newScore: input.score,
            oldFeedback: existing.feedback,
            newFeedback: input.feedback ?? null,
            reason: 'UPSERT',
          },
        })
        return updated
      }
      return tx.grade.create({
        data: {
          assignmentId: input.assignmentId,
          studentId: input.studentId,
          score: input.score,
          feedback: input.feedback ?? null,
        },
      })
    })
    await this.risk.enqueue({ userId: user.userId, classroomId: assignment.classroomId, studentId: input.studentId })
    return serializeGrade(row)
  }

  async update(user: AuthUser, id: string, input: UpdateGradeInput) {
    const existing = await this.gradeOwned(user, id)
    assertScore(input.score, existing.assignment.maxScore)
    const row = await this.classrooms.prisma.$transaction(async (tx) => {
      const updated = await tx.grade.update({
        where: { id },
        data: { score: input.score, feedback: input.feedback ?? null },
      })
      await tx.gradeChangeLog.create({
        data: {
          gradeId: id,
          changedBy: user.userId,
          oldScore: existing.score,
          newScore: input.score,
          oldFeedback: existing.feedback,
          newFeedback: input.feedback ?? null,
          reason: input.reason,
        },
      })
      return updated
    })
    await this.risk.enqueue({ userId: user.userId, classroomId: existing.assignment.classroomId, studentId: existing.studentId })
    return serializeGrade(row)
  }

  async bulk(user: AuthUser, input: BulkGradesInput) {
    const ok: unknown[] = []
    const failed: unknown[] = []
    for (const row of input) {
      try {
        ok.push(await this.upsert(user, row))
      } catch (err) {
        failed.push({ input: row, error: err instanceof Error ? err.message : String(err) })
      }
    }
    return { ok, failed }
  }

  async delete(user: AuthUser, id: string): Promise<void> {
    const existing = await this.gradeOwned(user, id)
    await this.classrooms.prisma.$transaction([
      this.classrooms.prisma.gradeChangeLog.create({
        data: {
          gradeId: id,
          changedBy: user.userId,
          oldScore: existing.score,
          newScore: null,
          oldFeedback: existing.feedback,
          newFeedback: null,
          reason: 'DELETE',
        },
      }),
      this.classrooms.prisma.grade.delete({ where: { id } }),
    ])
    await this.risk.enqueue({ userId: user.userId, classroomId: existing.assignment.classroomId, studentId: existing.studentId })
  }

  private async assignmentForGrade(user: AuthUser, assignmentId: string, studentId: string) {
    const assignment = await this.classrooms.prisma.assignment.findUnique({ where: { id: assignmentId } })
    if (!assignment) throw notFound('Assignment not found')
    await this.classrooms.requireStudentInClassroom(user, assignment.classroomId, studentId)
    return assignment
  }

  private async gradeOwned(user: AuthUser, id: string) {
    const grade = await this.classrooms.prisma.grade.findUnique({
      where: { id },
      include: { assignment: true },
    })
    if (!grade) throw notFound('Grade not found')
    await this.classrooms.requireStudentInClassroom(user, grade.assignment.classroomId, grade.studentId)
    return grade
  }
}

export function serializeGrade(g: { id: string; assignmentId: string; studentId: string; score: number | null; feedback: string | null; syncStatus: unknown; syncedAt: Date | null; createdAt: Date; updatedAt: Date }) {
  return {
    id: g.id,
    assignmentId: g.assignmentId,
    studentId: g.studentId,
    score: g.score,
    feedback: g.feedback,
    syncStatus: g.syncStatus,
    syncedAt: g.syncedAt?.toISOString() ?? null,
    createdAt: g.createdAt.toISOString(),
    updatedAt: g.updatedAt.toISOString(),
  }
}

function assertScore(score: number | null, maxScore: number): void {
  if (score !== null && score > maxScore) {
    throw new BusinessException({
      status: 400,
      code: ErrorCodes.VALIDATION_ERROR,
      message: 'Score cannot exceed assignment maxScore',
    })
  }
}

function notFound(message: string): never {
  throw new BusinessException({ status: 404, code: ErrorCodes.NOT_FOUND, message })
}
