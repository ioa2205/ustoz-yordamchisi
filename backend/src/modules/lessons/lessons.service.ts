import { Injectable } from '@nestjs/common'
import { Prisma, type LessonPlan, Locale } from '@prisma/client'
import type {
  CreateLessonPlanManualInput,
  LessonPlanItem,
  UpdateLessonPlanInput,
} from '@app/zod-schemas/library'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import { LessonsRepository, type ListLessonsArgs } from './lessons.repository.js'

const AI_TO_LOCALE: Record<string, Locale> = { en: Locale.EN, ru: Locale.RU, uz: Locale.UZ }

@Injectable()
export class LessonsService {
  constructor(private readonly repo: LessonsRepository) {}

  async list(args: ListLessonsArgs): Promise<{ items: LessonPlanItem[]; nextCursor: string | null }> {
    const rows = await this.repo.list(args)
    const hasMore = rows.length > args.limit
    const items = (hasMore ? rows.slice(0, args.limit) : rows).map(serialize)
    const nextCursor = hasMore ? items[items.length - 1]!.id : null
    return { items, nextCursor }
  }

  async getOne(ownerId: string, id: string): Promise<LessonPlanItem> {
    const row = await this.repo.findById(ownerId, id)
    if (!row) throw notFound()
    return serialize(row)
  }

  async verifyGenerateLinks(
    ownerId: string,
    classroomId?: string,
    calendarEventId?: string,
  ): Promise<void> {
    if (classroomId) await this.requireOwnedClassroom(ownerId, classroomId)
    if (calendarEventId) await this.requireOwnedCalendarEvent(ownerId, calendarEventId)
  }

  async createManual(ownerId: string, input: CreateLessonPlanManualInput): Promise<LessonPlanItem> {
    if (input.classroomId) await this.requireOwnedClassroom(ownerId, input.classroomId)
    const row = await this.repo.create({
      ownerId,
      title: input.title,
      subject: input.subject,
      gradeLevel: input.gradeLevel ?? null,
      durationMinutes: input.durationMinutes ?? null,
      language: AI_TO_LOCALE[input.language] ?? Locale.EN,
      objectives: input.objectives,
      materials: input.materials,
      activities: input.activities as Prisma.InputJsonValue,
      homework: input.homework ?? null,
      boardPlan: input.boardPlan ?? null,
      topicId: input.topicId ?? null,
      classroomId: input.classroomId ?? null,
      reviewedAt: new Date(),
      tags: input.tags,
      promptVersion: 'manual',
      modelUsed: 'manual',
    })
    return serialize(row)
  }

  async update(
    ownerId: string,
    id: string,
    patch: UpdateLessonPlanInput,
  ): Promise<LessonPlanItem> {
    const existing = await this.requireOwned(ownerId, id)
    if (patch.classroomId) await this.requireOwnedClassroom(ownerId, patch.classroomId)
    const data: Prisma.LessonPlanUpdateInput = {}
    if (patch.title !== undefined) data.title = patch.title
    if (patch.subject !== undefined) data.subject = patch.subject
    if (patch.gradeLevel !== undefined) data.gradeLevel = patch.gradeLevel
    if (patch.durationMinutes !== undefined) data.durationMinutes = patch.durationMinutes
    if (patch.objectives !== undefined) data.objectives = patch.objectives
    if (patch.materials !== undefined) data.materials = patch.materials
    if (patch.activities !== undefined) data.activities = patch.activities as Prisma.InputJsonValue
    if (patch.homework !== undefined) data.homework = patch.homework
    if (patch.boardPlan !== undefined) data.boardPlan = patch.boardPlan
    if (patch.tags !== undefined) data.tags = patch.tags
    if (patch.topicId !== undefined) {
      data.topic = patch.topicId === null ? { disconnect: true } : { connect: { id: patch.topicId } }
    }
    if (patch.classroomId !== undefined) {
      data.classroom =
        patch.classroomId === null ? { disconnect: true } : { connect: { id: patch.classroomId } }
    }
    if (existing.reviewedAt === null || patch.reviewed) {
      data.reviewedAt = existing.reviewedAt ?? new Date()
    }
    const updated = await this.repo.update(id, data)
    return serialize(updated)
  }

  async softDelete(ownerId: string, id: string): Promise<void> {
    await this.requireOwned(ownerId, id)
    await this.repo.softDelete(id)
  }

  async duplicate(ownerId: string, id: string): Promise<LessonPlanItem> {
    const src = await this.requireOwned(ownerId, id)
    const row = await this.repo.create({
      ownerId,
      title: `${src.title} (copy)`,
      subject: src.subject,
      gradeLevel: src.gradeLevel,
      durationMinutes: src.durationMinutes,
      language: src.language,
      objectives: src.objectives,
      materials: src.materials,
      activities: src.activities as Prisma.InputJsonValue,
      homework: src.homework,
      boardPlan: src.boardPlan,
      imageUrl: src.imageUrl,
      topicId: src.topicId,
      classroomId: src.classroomId,
      reviewedAt: new Date(),
      tags: src.tags,
      promptVersion: src.promptVersion,
      modelUsed: src.modelUsed,
    })
    return serialize(row)
  }

  private async requireOwned(ownerId: string, id: string): Promise<LessonPlan> {
    const row = await this.repo.findById(ownerId, id)
    if (!row) throw notFound()
    return row
  }

  private async requireOwnedClassroom(ownerId: string, classroomId: string): Promise<void> {
    const row = await this.repo.findOwnedClassroom(ownerId, classroomId)
    if (!row) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Classroom not found',
      })
    }
  }

  private async requireOwnedCalendarEvent(ownerId: string, calendarEventId: string): Promise<void> {
    const row = await this.repo.findOwnedCalendarEvent(ownerId, calendarEventId)
    if (!row) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Calendar event not found',
      })
    }
  }
}

function notFound(): BusinessException {
  return new BusinessException({
    status: 404,
    code: ErrorCodes.NOT_FOUND,
    message: 'Lesson plan not found',
  })
}

export function serialize(row: LessonPlan): LessonPlanItem {
  return {
    id: row.id,
    ownerId: row.ownerId,
    topicId: row.topicId,
    classroomId: row.classroomId,
    title: row.title,
    subject: row.subject,
    gradeLevel: row.gradeLevel,
    durationMinutes: row.durationMinutes,
    language: row.language,
    objectives: row.objectives,
    materials: row.materials,
    activities: (row.activities ?? []) as LessonPlanItem['activities'],
    homework: row.homework,
    boardPlan: row.boardPlan,
    imageUrl: row.imageUrl,
    tags: row.tags,
    promptVersion: row.promptVersion,
    modelUsed: row.modelUsed,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export { AI_TO_LOCALE }
