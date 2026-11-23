import { randomUUID } from 'node:crypto'
import { Injectable } from '@nestjs/common'
import type { CalendarEvent, CalendarEventType, Prisma } from '@prisma/client'
import type {
  CalendarEventItem,
  CalendarEventsQuery,
  CalendarEventsResponse,
  CalendarSeriesCreateInput,
  CalendarSeriesUpdateInput,
  CreateCalendarEventInput,
  UpdateCalendarEventInput,
} from '@app/zod-schemas/calendar'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import { PrismaService } from '../../prisma/prisma.service.js'

const EVENT_INCLUDE = {
  lessonPlan: { select: { id: true, title: true, reviewedAt: true, deletedAt: true } },
} as const

type CalendarEventWithLesson = Prisma.CalendarEventGetPayload<{ include: typeof EVENT_INCLUDE }>

@Injectable()
export class CalendarService {
  constructor(private readonly prisma: PrismaService) {}

  async listEvents(userId: string, q: CalendarEventsQuery): Promise<CalendarEventsResponse> {
    const from = parseDate(q.from)
    const to = parseDate(q.to)
    if (from.getTime() > to.getTime()) {
      throw new BusinessException({
        status: 400,
        code: ErrorCodes.VALIDATION_ERROR,
        message: 'calendar.from must be <= calendar.to',
      })
    }
    const rows = await this.prisma.calendarEvent.findMany({
      where: {
        ownerId: userId,
        startsAt: { lt: to },
        endsAt: { gt: from },
        ...(q.type ? { type: q.type as CalendarEventType } : {}),
      },
      include: EVENT_INCLUDE,
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
      take: q.limit,
    })
    const items: CalendarEventItem[] = rows.map(serializeEvent)
    return { items }
  }

  async createEvent(userId: string, input: CreateCalendarEventInput): Promise<CalendarEventItem> {
    const startsAt = parseDate(input.startsAt)
    const endsAt = parseDate(input.endsAt)
    assertRange(startsAt, endsAt)
    if (input.categoryId) await this.requireCategory(userId, input.categoryId)
    if (input.classroomId) await this.requireClassroom(userId, input.classroomId)
    if (input.lessonPlanId) await this.requireLessonPlan(userId, input.lessonPlanId)

    // Google Calendar sync is pull-only today (sync-google-calendar.processor.ts);
    // local events and timetable series are not pushed to Google.
    const row = await this.prisma.calendarEvent.create({
      data: {
        ownerId: userId,
        title: input.title,
        description: input.description ?? null,
        location: input.location ?? null,
        type: input.type as CalendarEventType,
        startsAt,
        endsAt,
        allDay: input.allDay,
        categoryId: input.categoryId ?? null,
        classroomId: input.classroomId ?? null,
        lessonPlanId: input.lessonPlanId ?? null,
      },
      include: EVENT_INCLUDE,
    })
    return serializeEvent(row)
  }

  async updateEvent(
    userId: string,
    eventId: string,
    input: UpdateCalendarEventInput,
  ): Promise<CalendarEventItem> {
    const existing = await this.requireEvent(userId, eventId)
    // Google-sourced events are read-only mirrors; editing them locally would
    // be clobbered on the next sync, so reject the write rather than lie.
    if (existing.type === 'GOOGLE') {
      throw new BusinessException({
        status: 409,
        code: ErrorCodes.CONFLICT,
        message: 'Google Calendar events are read-only; edit them in Google Calendar',
      })
    }
    if (input.categoryId) await this.requireCategory(userId, input.categoryId)
    if (input.classroomId) await this.requireClassroom(userId, input.classroomId)
    if (input.lessonPlanId) await this.requireLessonPlan(userId, input.lessonPlanId)

    const startsAt = input.startsAt !== undefined ? parseDate(input.startsAt) : existing.startsAt
    const endsAt = input.endsAt !== undefined ? parseDate(input.endsAt) : existing.endsAt
    assertRange(startsAt, endsAt)

    const data: Prisma.CalendarEventUpdateInput = {}
    if (input.title !== undefined) data.title = input.title
    if (input.description !== undefined) data.description = input.description ?? null
    if (input.location !== undefined) data.location = input.location ?? null
    if (input.type !== undefined) data.type = input.type as CalendarEventType
    if (input.startsAt !== undefined) data.startsAt = startsAt
    if (input.endsAt !== undefined) data.endsAt = endsAt
    if (input.allDay !== undefined) data.allDay = input.allDay
    if (input.categoryId !== undefined) {
      data.category = input.categoryId
        ? { connect: { id: input.categoryId } }
        : { disconnect: true }
    }
    if (input.classroomId !== undefined) {
      data.classroom = input.classroomId
        ? { connect: { id: input.classroomId } }
        : { disconnect: true }
    }
    if (input.lessonPlanId !== undefined) {
      data.lessonPlan = input.lessonPlanId
        ? { connect: { id: input.lessonPlanId } }
        : { disconnect: true }
    }

    const row = await this.prisma.calendarEvent.update({
      where: { id: eventId },
      data,
      include: EVENT_INCLUDE,
    })
    return serializeEvent(row)
  }

  async deleteEvent(userId: string, eventId: string): Promise<void> {
    await this.requireEvent(userId, eventId)
    await this.prisma.calendarEvent.delete({ where: { id: eventId } })
  }

  async createSeries(
    userId: string,
    input: CalendarSeriesCreateInput,
  ): Promise<{ seriesId: string; count: number }> {
    if (input.categoryId) await this.requireCategory(userId, input.categoryId)
    if (input.classroomId) await this.requireClassroom(userId, input.classroomId)

    const ranges = input.occurrences.map((occ) => {
      const startsAt = parseDate(occ.startsAt)
      const endsAt = parseDate(occ.endsAt)
      assertRange(startsAt, endsAt)
      return { startsAt, endsAt }
    })

    const seriesId = randomUUID()
    // Google Calendar sync is pull-only today (sync-google-calendar.processor.ts);
    // local events and timetable series are not pushed to Google.
    const result = await this.prisma.calendarEvent.createMany({
      data: ranges.map(({ startsAt, endsAt }) => ({
        ownerId: userId,
        seriesId,
        title: input.title,
        description: input.description ?? null,
        location: input.location ?? null,
        type: input.type as CalendarEventType,
        startsAt,
        endsAt,
        allDay: false,
        categoryId: input.categoryId ?? null,
        classroomId: input.classroomId ?? null,
      })),
    })
    return { seriesId, count: result.count }
  }

  async updateSeries(
    userId: string,
    seriesId: string,
    input: CalendarSeriesUpdateInput,
    from?: string,
  ): Promise<{ count: number }> {
    if (input.categoryId) await this.requireCategory(userId, input.categoryId)
    if (input.classroomId) await this.requireClassroom(userId, input.classroomId)

    const fromDate = from !== undefined ? parseDate(from) : undefined
    const data: Prisma.CalendarEventUncheckedUpdateManyInput = {}
    if (input.title !== undefined) data.title = input.title
    if (input.description !== undefined) data.description = input.description ?? null
    if (input.location !== undefined) data.location = input.location ?? null
    if (input.categoryId !== undefined) data.categoryId = input.categoryId ?? null
    if (input.classroomId !== undefined) data.classroomId = input.classroomId ?? null

    const result = await this.prisma.calendarEvent.updateMany({
      where: {
        ownerId: userId,
        seriesId,
        ...(fromDate ? { startsAt: { gte: fromDate } } : {}),
      },
      data,
    })
    return { count: result.count }
  }

  async deleteSeries(userId: string, seriesId: string, from?: string): Promise<void> {
    const fromDate = from !== undefined ? parseDate(from) : undefined
    await this.prisma.calendarEvent.deleteMany({
      where: {
        ownerId: userId,
        seriesId,
        ...(fromDate ? { startsAt: { gte: fromDate } } : {}),
      },
    })
  }

  private async requireEvent(userId: string, eventId: string): Promise<CalendarEvent> {
    const row = await this.prisma.calendarEvent.findFirst({
      where: { id: eventId, ownerId: userId },
    })
    if (!row) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Calendar event not found',
      })
    }
    return row
  }

  private async requireCategory(userId: string, categoryId: string): Promise<void> {
    const row = await this.prisma.calendarCategory.findFirst({
      where: { id: categoryId, ownerId: userId },
      select: { id: true },
    })
    if (!row) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Calendar category not found',
      })
    }
  }

  private async requireClassroom(userId: string, classroomId: string): Promise<void> {
    const row = await this.prisma.classroom.findFirst({
      where: { id: classroomId, teacherId: userId, deletedAt: null },
      select: { id: true },
    })
    if (!row) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Classroom not found',
      })
    }
  }

  private async requireLessonPlan(userId: string, lessonPlanId: string): Promise<void> {
    const row = await this.prisma.lessonPlan.findFirst({
      where: { id: lessonPlanId, ownerId: userId, deletedAt: null },
      select: { id: true },
    })
    if (!row) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Lesson plan not found',
      })
    }
  }
}

function serializeEvent(row: CalendarEventWithLesson): CalendarEventItem {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    location: row.location,
    type: row.type,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    allDay: row.allDay,
    categoryId: row.categoryId,
    classroomId: row.classroomId,
    lessonPlanId: row.lessonPlanId,
    seriesId: row.seriesId,
    lessonPlan:
      row.lessonPlan && !row.lessonPlan.deletedAt
        ? {
            id: row.lessonPlan.id,
            title: row.lessonPlan.title,
            reviewedAt: row.lessonPlan.reviewedAt ? row.lessonPlan.reviewedAt.toISOString() : null,
          }
        : null,
  }
}

function assertRange(startsAt: Date, endsAt: Date): void {
  if (startsAt.getTime() > endsAt.getTime()) {
    throw new BusinessException({
      status: 400,
      code: ErrorCodes.VALIDATION_ERROR,
      message: 'calendar.startsAt must be <= calendar.endsAt',
    })
  }
}

function parseDate(value: string): Date {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) {
    throw new BusinessException({
      status: 400,
      code: ErrorCodes.VALIDATION_ERROR,
      message: `Invalid date: ${value}`,
    })
  }
  return d
}
