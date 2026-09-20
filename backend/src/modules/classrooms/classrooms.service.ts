import { Injectable } from '@nestjs/common'
import { AssignmentType, Prisma, type Classroom, type GradeCategory, type LearningStandard } from '@prisma/client'
import type {
  AssignmentListQuery,
  CreateAssignmentInput,
  CreateClassroomInput,
  GenerateAssignmentInput,
  GradeCategoryInput,
  LinkStandardsInput,
  UpdateAssignmentInput,
  UpdateClassroomInput,
  UpdateEnrollmentInput,
  UpdateGradeCategoryInput,
  LearningStandardInput,
  UpdateLearningStandardInput,
  BulkLearningStandardsInput,
} from '@app/zod-schemas/academic'
import type { AuthUser } from '../../common/types/auth.types.js'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import { RedisService } from '../../redis/redis.service.js'
import { AiGenerationProducer } from '../jobs/producers/ai-generation.producer.js'
import { RecomputeRiskProducer } from '../jobs/producers/recompute-risk.producer.js'
import { ClassroomsRepository, nullableDate } from './classrooms.repository.js'

@Injectable()
export class ClassroomsService {
  constructor(
    private readonly repo: ClassroomsRepository,
    private readonly redis: RedisService,
    private readonly ai: AiGenerationProducer,
    private readonly riskProducer: RecomputeRiskProducer,
  ) {}

  async list(user: AuthUser, q: { archived: boolean; cursor?: string | undefined; limit: number; q?: string | undefined }) {
    const rows = await this.repo.prisma.classroom.findMany({
      where: {
        deletedAt: null,
        ...(this.repo.canReadAcrossOwners(user) ? {} : { teacherId: user.userId }),
        ...(q.archived ? { archivedAt: { not: null } } : { archivedAt: null }),
        ...(q.q
          ? {
              OR: [
                { name: { contains: q.q, mode: 'insensitive' } },
                { subject: { contains: q.q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
      include: { _count: { select: { enrollments: { where: { status: 'ACTIVE' } } } } },
    })
    const data = rows.slice(0, q.limit).map((c) => serializeClassroom(c, c._count.enrollments))
    return { data, pageInfo: { nextCursor: rows.length > q.limit ? data.at(-1)?.id ?? null : null } }
  }

  async create(user: AuthUser, input: CreateClassroomInput) {
    const row = await this.repo.prisma.classroom.create({
      data: {
        teacherId: user.userId,
        name: input.name,
        subject: input.subject,
        gradeLevel: input.gradeLevel ?? null,
        academicYear: input.academicYear ?? null,
        schedule: input.schedule === undefined ? Prisma.DbNull : (input.schedule as Prisma.InputJsonValue),
      },
      include: { _count: { select: { enrollments: { where: { status: 'ACTIVE' } } } } },
    })
    return serializeClassroom(row, row._count.enrollments)
  }

  async get(user: AuthUser, id: string) {
    await this.repo.requireClassroom(user, id)
    const row = await this.repo.prisma.classroom.findUniqueOrThrow({
      where: { id },
      include: {
        enrollments: {
          where: { status: 'ACTIVE' },
          include: { student: true },
          orderBy: { enrolledAt: 'asc' },
        },
        _count: { select: { enrollments: { where: { status: 'ACTIVE' } } } },
      },
    })
    return {
      ...serializeClassroom(row, row._count.enrollments),
      students: row.enrollments.map((e) => serializeStudent(e.student)),
    }
  }

  async update(user: AuthUser, id: string, patch: UpdateClassroomInput) {
    await this.repo.requireClassroom(user, id)
    const data: Prisma.ClassroomUpdateInput = {}
    if (patch.name !== undefined) data.name = patch.name
    if (patch.subject !== undefined) data.subject = patch.subject
    if (patch.gradeLevel !== undefined) data.gradeLevel = patch.gradeLevel
    if (patch.academicYear !== undefined) data.academicYear = patch.academicYear
    if (patch.isActive !== undefined) data.isActive = patch.isActive
    if (patch.schedule !== undefined) data.schedule = patch.schedule === null ? Prisma.DbNull : patch.schedule as Prisma.InputJsonValue
    const row = await this.repo.prisma.classroom.update({
      where: { id },
      data,
      include: { _count: { select: { enrollments: { where: { status: 'ACTIVE' } } } } },
    })
    await this.invalidateDashboard(id)
    return serializeClassroom(row, row._count.enrollments)
  }

  async softDelete(user: AuthUser, id: string): Promise<void> {
    await this.repo.requireClassroom(user, id)
    const now = new Date()
    // Callback form: inside a tenant scope each array element would open its
    // own scoped transaction, so the two writes would not be atomic.
    await this.repo.prisma.$transaction(async (tx) => {
      await tx.classroom.update({ where: { id }, data: { deletedAt: now, archivedAt: now, isActive: false } })
      await tx.enrollment.updateMany({ where: { classroomId: id }, data: { status: 'DROPPED', droppedAt: now } })
    })
    await this.invalidateDashboard(id)
  }

  async archive(user: AuthUser, id: string, archived: boolean) {
    await this.repo.requireClassroom(user, id)
    const row = await this.repo.prisma.classroom.update({
      where: { id },
      data: { archivedAt: archived ? new Date() : null, isActive: !archived },
      include: { _count: { select: { enrollments: { where: { status: 'ACTIVE' } } } } },
    })
    await this.invalidateDashboard(id)
    return serializeClassroom(row, row._count.enrollments)
  }

  async dashboard(user: AuthUser, id: string) {
    await this.repo.requireClassroom(user, id)
    const key = `classroom:dashboard:${id}`
    const cached = await this.redis.getJson<Record<string, unknown>>(key)
    if (cached) return cached
    const [studentCount, grades, recentRisks, lastAssignments] = await Promise.all([
      this.repo.prisma.enrollment.count({ where: { classroomId: id, status: 'ACTIVE' } }),
      this.repo.prisma.grade.findMany({
        where: { assignment: { classroomId: id }, score: { not: null } },
        select: { score: true, assignment: { select: { maxScore: true } } },
      }),
      this.repo.prisma.riskScore.findMany({
        where: { classroomId: id },
        orderBy: { computedAt: 'desc' },
        take: 10,
        include: { student: { select: { fullName: true } } },
      }),
      this.repo.prisma.assignment.findMany({
        where: { classroomId: id },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 5,
      }),
    ])
    const avgGrade = grades.length
      ? grades.reduce((sum, g) => sum + ((g.score ?? 0) / Math.max(g.assignment.maxScore, 1)) * 100, 0) / grades.length
      : null
    const response = {
      classroomId: id,
      studentCount,
      avgGrade: avgGrade === null ? null : Math.round(avgGrade * 100) / 100,
      recentRiskScoreDeltas: recentRisks.map(serializeRiskScore),
      lastAssignments: lastAssignments.map(serializeAssignment),
    }
    await this.redis.setJson(key, response, 60)
    return response
  }

  async enroll(user: AuthUser, classroomId: string, studentId: string) {
    await this.repo.requireClassroom(user, classroomId)
    await this.repo.requireStudent(user, studentId)
    const row = await this.repo.prisma.enrollment.upsert({
      where: { classroomId_studentId: { classroomId, studentId } },
      create: { classroomId, studentId, status: 'ACTIVE' },
      update: { status: 'ACTIVE', droppedAt: null },
    })
    await this.invalidateDashboard(classroomId)
    return serializeEnrollment(row)
  }

  async updateEnrollment(user: AuthUser, classroomId: string, enrollmentId: string, input: UpdateEnrollmentInput) {
    await this.repo.requireClassroom(user, classroomId)
    const existing = await this.repo.prisma.enrollment.findFirst({ where: { id: enrollmentId, classroomId } })
    if (!existing) throw notFound('Enrollment not found')
    const row = await this.repo.prisma.enrollment.update({
      where: { id: enrollmentId },
      data: { status: input.status, droppedAt: input.status === 'DROPPED' ? new Date() : null },
    })
    await this.invalidateDashboard(classroomId)
    return serializeEnrollment(row)
  }

  async dropEnrollment(user: AuthUser, classroomId: string, enrollmentId: string): Promise<void> {
    await this.updateEnrollment(user, classroomId, enrollmentId, { status: 'DROPPED' })
  }

  async listAssignments(user: AuthUser, classroomId: string, q: AssignmentListQuery) {
    await this.repo.requireClassroom(user, classroomId)
    const rows = await this.repo.prisma.assignment.findMany({
      where: {
        classroomId,
        ...(q.type ? { type: q.type as AssignmentType } : {}),
        ...(q.since || q.until ? { assignedAt: { ...(q.since ? { gte: new Date(q.since) } : {}), ...(q.until ? { lte: new Date(q.until) } : {}) } } : {}),
      },
      orderBy: [{ assignedAt: 'desc' }, { id: 'desc' }],
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
      include: { standards: true },
    })
    const data = rows.slice(0, q.limit).map(serializeAssignment)
    return { data, pageInfo: { nextCursor: rows.length > q.limit ? data.at(-1)?.id ?? null : null } }
  }

  async createAssignment(user: AuthUser, classroomId: string, input: CreateAssignmentInput) {
    await this.validateAssignmentRelations(user, classroomId, input.topicId, input.categoryId)
    const row = await this.repo.prisma.assignment.create({
      data: {
        classroomId,
        topicId: input.topicId ?? null,
        categoryId: input.categoryId ?? null,
        title: input.title,
        description: input.description ?? null,
        type: input.type as AssignmentType,
        maxScore: input.maxScore,
        assignedAt: input.assignedAt ? new Date(input.assignedAt) : new Date(),
        dueAt: input.dueAt ? new Date(input.dueAt) : null,
        isPublished: input.isPublished ?? false,
      },
      include: { standards: true },
    })
    await this.invalidateDashboard(classroomId)
    return serializeAssignment(row)
  }

  async getAssignment(user: AuthUser, id: string) {
    const row = await this.assignmentOwned(user, id)
    return serializeAssignment(row)
  }

  async updateAssignment(user: AuthUser, id: string, input: UpdateAssignmentInput) {
    const current = await this.assignmentOwned(user, id)
    await this.validateAssignmentRelations(user, current.classroomId, input.topicId, input.categoryId)
    const data: Prisma.AssignmentUpdateInput = {}
    if (input.title !== undefined) data.title = input.title
    if (input.description !== undefined) data.description = input.description
    if (input.type !== undefined) data.type = input.type as AssignmentType
    if (input.maxScore !== undefined) data.maxScore = input.maxScore
    if (input.assignedAt !== undefined) data.assignedAt = new Date(input.assignedAt)
    if (input.dueAt !== undefined) data.dueAt = input.dueAt ? new Date(input.dueAt) : null
    if (input.isPublished !== undefined) data.isPublished = input.isPublished
    if (input.topicId !== undefined) data.topic = input.topicId ? { connect: { id: input.topicId } } : { disconnect: true }
    if (input.categoryId !== undefined) data.category = input.categoryId ? { connect: { id: input.categoryId } } : { disconnect: true }
    const row = await this.repo.prisma.assignment.update({ where: { id }, data, include: { standards: true } })
    await this.invalidateDashboard(row.classroomId)
    return serializeAssignment(row)
  }

  async deleteAssignment(user: AuthUser, id: string): Promise<void> {
    const row = await this.assignmentOwned(user, id)
    await this.repo.prisma.assignment.delete({ where: { id } })
    await this.invalidateDashboard(row.classroomId)
  }

  async publishAssignment(user: AuthUser, id: string, isPublished: boolean) {
    await this.assignmentOwned(user, id)
    const row = await this.repo.prisma.assignment.update({ where: { id }, data: { isPublished }, include: { standards: true } })
    await this.invalidateDashboard(row.classroomId)
    return serializeAssignment(row)
  }

  async linkStandards(user: AuthUser, id: string, input: LinkStandardsInput) {
    const assignment = await this.assignmentOwned(user, id)
    const count = await this.repo.prisma.learningStandard.count({
      where: { id: { in: input.standardIds }, classroomId: assignment.classroomId },
    })
    if (count !== new Set(input.standardIds).size) throw validation('All standards must belong to the assignment classroom')
    await this.repo.prisma.$transaction(async (tx) => {
      await tx.assignmentStandard.deleteMany({ where: { assignmentId: id } })
      for (const standardId of input.standardIds) {
        await tx.assignmentStandard.create({ data: { assignmentId: id, standardId } })
      }
    })
    const row = await this.repo.prisma.assignment.findUniqueOrThrow({ where: { id }, include: { standards: true } })
    return serializeAssignment(row)
  }

  async generateAssignment(user: AuthUser, classroomId: string, input: GenerateAssignmentInput, requestId?: string) {
    await this.repo.requireClassroom(user, classroomId)
    const enqueueArgs = {
      userId: user.userId,
      feature: 'assignment-suggestion',
      payload: { classroomId, ...input },
      ...(requestId !== undefined ? { requestId } : {}),
    } as const
    const { jobId, requestId: rid } = await this.ai.enqueueGeneric(enqueueArgs)
    return { jobId, requestId: rid, status: 'queued' as const }
  }

  async listCategories(user: AuthUser, classroomId: string) {
    await this.repo.requireClassroom(user, classroomId)
    const rows = await this.repo.prisma.gradeCategory.findMany({
      where: { classroomId },
      orderBy: { name: 'asc' },
      include: { _count: { select: { assignments: true } } },
    })
    return rows.map((r) => serializeCategory(r, r._count.assignments))
  }

  async createCategory(user: AuthUser, classroomId: string, input: GradeCategoryInput) {
    await this.repo.requireClassroom(user, classroomId)
    const row = await this.repo.prisma.gradeCategory.create({
      data: {
        classroomId,
        name: input.name,
        weight: input.weight,
        dropLowest: input.dropLowest,
        color: input.color ?? null,
      },
    })
    return serializeCategory(row, 0)
  }

  async updateCategory(user: AuthUser, categoryId: string, input: UpdateGradeCategoryInput) {
    const current = await this.categoryOwned(user, categoryId)
    const data: Prisma.GradeCategoryUpdateInput = {}
    if (input.name !== undefined) data.name = input.name
    if (input.weight !== undefined) data.weight = input.weight
    if (input.dropLowest !== undefined) data.dropLowest = input.dropLowest
    if (input.color !== undefined) data.color = input.color
    const row = await this.repo.prisma.gradeCategory.update({ where: { id: categoryId }, data })
    const assignmentCount = await this.repo.prisma.assignment.count({ where: { categoryId } })
    await this.invalidateDashboard(current.classroomId)
    return serializeCategory(row, assignmentCount)
  }

  async deleteCategory(user: AuthUser, categoryId: string): Promise<void> {
    const current = await this.categoryOwned(user, categoryId)
    await this.repo.prisma.gradeCategory.delete({ where: { id: categoryId } })
    await this.invalidateDashboard(current.classroomId)
  }

  async listStandards(user: AuthUser, classroomId: string) {
    await this.repo.requireClassroom(user, classroomId)
    const rows = await this.repo.prisma.learningStandard.findMany({ where: { classroomId }, orderBy: { code: 'asc' } })
    return rows.map(serializeStandard)
  }

  async createStandard(user: AuthUser, classroomId: string, input: LearningStandardInput) {
    await this.repo.requireClassroom(user, classroomId)
    const row = await this.repo.prisma.learningStandard.create({
      data: { classroomId, code: input.code, title: input.title, description: input.description ?? null },
    })
    return serializeStandard(row)
  }

  async bulkStandards(user: AuthUser, classroomId: string, input: BulkLearningStandardsInput) {
    await this.repo.requireClassroom(user, classroomId)
    const ok: unknown[] = []
    const failed: unknown[] = []
    for (const standard of input.standards) {
      try {
        ok.push(await this.createStandard(user, classroomId, standard))
      } catch (err) {
        failed.push({ input: standard, error: err instanceof Error ? err.message : String(err) })
      }
    }
    return { ok, failed }
  }

  async updateStandard(user: AuthUser, standardId: string, input: UpdateLearningStandardInput) {
    await this.standardOwned(user, standardId)
    const data: Prisma.LearningStandardUpdateInput = {}
    if (input.code !== undefined) data.code = input.code
    if (input.title !== undefined) data.title = input.title
    if (input.description !== undefined) data.description = input.description
    const row = await this.repo.prisma.learningStandard.update({ where: { id: standardId }, data })
    return serializeStandard(row)
  }

  async deleteStandard(user: AuthUser, standardId: string): Promise<void> {
    await this.standardOwned(user, standardId)
    await this.repo.prisma.learningStandard.delete({ where: { id: standardId } })
  }

  async recomputeClassRisk(user: AuthUser, classroomId: string, requestId?: string) {
    await this.repo.requireClassroom(user, classroomId)
    const { jobId, requestId: rid } = await this.riskProducer.enqueue({
      userId: user.userId,
      classroomId,
      ...(requestId !== undefined ? { requestId } : {}),
    })
    return { jobId, requestId: rid, status: 'queued' as const }
  }

  async invalidateDashboard(classroomId: string): Promise<void> {
    await this.redis.del(`classroom:dashboard:${classroomId}`)
  }

  private async validateAssignmentRelations(user: AuthUser, classroomId: string, topicId?: string | null, categoryId?: string | null) {
    await this.repo.requireClassroom(user, classroomId)
    if (topicId) {
      const topic = await this.repo.prisma.syllabusTopic.findUnique({ where: { id: topicId }, include: { unit: true } })
      if (!topic || topic.unit.classroomId !== classroomId) throw validation('topicId must belong to the classroom syllabus')
    }
    if (categoryId) {
      const cat = await this.repo.prisma.gradeCategory.findUnique({ where: { id: categoryId } })
      if (!cat || cat.classroomId !== classroomId) throw validation('categoryId must belong to the classroom')
    }
  }

  private async assignmentOwned(user: AuthUser, id: string) {
    const row = await this.repo.prisma.assignment.findUnique({ where: { id }, include: { standards: true } })
    if (!row) throw notFound('Assignment not found')
    await this.repo.requireClassroom(user, row.classroomId)
    return row
  }

  private async categoryOwned(user: AuthUser, id: string): Promise<GradeCategory> {
    const row = await this.repo.prisma.gradeCategory.findUnique({ where: { id } })
    if (!row) throw notFound('Grade category not found')
    await this.repo.requireClassroom(user, row.classroomId)
    return row
  }

  private async standardOwned(user: AuthUser, id: string): Promise<LearningStandard> {
    const row = await this.repo.prisma.learningStandard.findUnique({ where: { id } })
    if (!row) throw notFound('Learning standard not found')
    await this.repo.requireClassroom(user, row.classroomId)
    return row
  }
}

export function serializeClassroom(c: Classroom, studentCount = 0) {
  return {
    id: c.id,
    teacherId: c.teacherId,
    name: c.name,
    subject: c.subject,
    gradeLevel: c.gradeLevel,
    academicYear: c.academicYear,
    schedule: c.schedule,
    isActive: c.isActive,
    isArchived: c.archivedAt !== null,
    archivedAt: nullableDate(c.archivedAt),
    studentCount,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  }
}

export function serializeStudent(s: { id: string; fullName: string; email: string | null; phoneE164: string | null; parentEmail: string | null; parentPhoneE164: string | null; avatarUrl: string | null; externalId: string | null; externalSource: unknown; isActive: boolean; createdAt: Date; updatedAt: Date }) {
  return {
    id: s.id,
    fullName: s.fullName,
    name: s.fullName,
    email: s.email,
    phoneE164: s.phoneE164,
    phone: s.phoneE164,
    parentEmail: s.parentEmail,
    parentPhoneE164: s.parentPhoneE164,
    parentPhone: s.parentPhoneE164,
    avatarUrl: s.avatarUrl,
    avatar: s.avatarUrl,
    externalId: s.externalId,
    externalSource: s.externalSource,
    isActive: s.isActive,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  }
}

export function serializeEnrollment(e: { id: string; classroomId: string; studentId: string; status: unknown; enrolledAt: Date; droppedAt: Date | null }) {
  return {
    id: e.id,
    classroomId: e.classroomId,
    studentId: e.studentId,
    status: e.status,
    enrolledAt: e.enrolledAt.toISOString(),
    droppedAt: nullableDate(e.droppedAt),
  }
}

export function serializeAssignment(a: { id: string; classroomId: string; topicId: string | null; categoryId: string | null; title: string; description: string | null; type: unknown; maxScore: number; assignedAt: Date; dueAt: Date | null; isPublished: boolean; createdAt: Date; updatedAt: Date; standards?: { standardId: string }[] }) {
  return {
    id: a.id,
    classroomId: a.classroomId,
    topicId: a.topicId,
    categoryId: a.categoryId,
    title: a.title,
    description: a.description,
    type: a.type,
    maxScore: a.maxScore,
    assignedAt: a.assignedAt.toISOString(),
    dueAt: nullableDate(a.dueAt),
    isPublished: a.isPublished,
    standardIds: a.standards?.map((s) => s.standardId) ?? [],
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  }
}

function serializeCategory(c: GradeCategory & { color?: string | null }, assignmentCount: number) {
  return {
    id: c.id,
    classroomId: c.classroomId,
    name: c.name,
    weight: c.weight,
    dropLowest: c.dropLowest,
    color: c.color ?? null,
    assignmentCount,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  }
}

function serializeStandard(s: LearningStandard) {
  return {
    id: s.id,
    classroomId: s.classroomId,
    code: s.code,
    title: s.title,
    description: s.description,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  }
}

export function serializeRiskScore(r: { id: string; classroomId: string; studentId: string; composite: number; level: unknown; gradeTrendScore: number | null; missingWorkScore: number | null; attendanceScore: number | null; recentPerformanceScore: number | null; aiPredictionScore: number | null; factors: unknown; computedAt: Date; student?: { fullName: string } }) {
  return {
    id: r.id,
    classroomId: r.classroomId,
    studentId: r.studentId,
    studentName: r.student?.fullName,
    composite: r.composite,
    score: r.composite,
    level: r.level,
    riskLevel: r.level,
    gradeTrendScore: r.gradeTrendScore,
    missingWorkScore: r.missingWorkScore,
    attendanceScore: r.attendanceScore,
    recentPerformanceScore: r.recentPerformanceScore,
    aiPredictionScore: r.aiPredictionScore,
    factors: r.factors,
    computedAt: r.computedAt.toISOString(),
  }
}

function notFound(message: string): never {
  throw new BusinessException({ status: 404, code: ErrorCodes.NOT_FOUND, message })
}

function validation(message: string): never {
  throw new BusinessException({ status: 400, code: ErrorCodes.VALIDATION_ERROR, message })
}
