import { Injectable } from '@nestjs/common'
import type { LessonPlan, Prisma } from '@prisma/client'
import { PrismaService } from '../../prisma/prisma.service.js'

export interface ListLessonsArgs {
  ownerId: string
  cursor?: string
  limit: number
  subject?: string
  gradeLevel?: string
  q?: string
  tags?: string[]
  classroomId?: string
}

@Injectable()
export class LessonsRepository {
  constructor(private readonly prisma: PrismaService) {}

  list(args: ListLessonsArgs): Promise<LessonPlan[]> {
    const where: Prisma.LessonPlanWhereInput = {
      ownerId: args.ownerId,
      deletedAt: null,
      ...(args.subject ? { subject: { equals: args.subject, mode: 'insensitive' } } : {}),
      ...(args.gradeLevel ? { gradeLevel: args.gradeLevel } : {}),
      ...(args.classroomId ? { classroomId: args.classroomId } : {}),
      ...(args.tags && args.tags.length ? { tags: { hasSome: args.tags } } : {}),
      ...(args.q
        ? {
            OR: [
              { title: { contains: args.q, mode: 'insensitive' } },
              { subject: { contains: args.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    }
    return this.prisma.lessonPlan.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: args.limit + 1,
      ...(args.cursor ? { cursor: { id: args.cursor }, skip: 1 } : {}),
    })
  }

  findById(ownerId: string, id: string): Promise<LessonPlan | null> {
    return this.prisma.lessonPlan.findFirst({
      where: { id, ownerId, deletedAt: null },
    })
  }

  findOwnedClassroom(teacherId: string, classroomId: string): Promise<{ id: string } | null> {
    return this.prisma.classroom.findFirst({
      where: { id: classroomId, teacherId, deletedAt: null },
      select: { id: true },
    })
  }

  findOwnedCalendarEvent(ownerId: string, calendarEventId: string): Promise<{ id: string } | null> {
    return this.prisma.calendarEvent.findFirst({
      where: { id: calendarEventId, ownerId },
      select: { id: true },
    })
  }

  create(data: Prisma.LessonPlanUncheckedCreateInput): Promise<LessonPlan> {
    return this.prisma.lessonPlan.create({ data })
  }

  update(id: string, data: Prisma.LessonPlanUpdateInput): Promise<LessonPlan> {
    return this.prisma.lessonPlan.update({ where: { id }, data })
  }

  softDelete(id: string): Promise<LessonPlan> {
    return this.prisma.lessonPlan.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
  }
}
