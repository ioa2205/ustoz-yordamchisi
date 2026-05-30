import { z } from 'zod'

export const CALENDAR_EVENT_TYPES = ['LESSON', 'MEETING', 'PERSONAL', 'OTHER', 'GOOGLE'] as const
export type CalendarEventTypeValue = (typeof CALENDAR_EVENT_TYPES)[number]

const isoDateTime = z.string().trim().min(1)

export const calendarEventsQuerySchema = z
  .object({
    from: isoDateTime,
    to: isoDateTime,
    type: z.enum(CALENDAR_EVENT_TYPES).optional(),
    limit: z.coerce.number().int().min(1).max(500).default(200),
  })
  .strict()
export type CalendarEventsQuery = z.infer<typeof calendarEventsQuerySchema>

export const calendarEventItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  location: z.string().nullable(),
  type: z.enum(CALENDAR_EVENT_TYPES),
  startsAt: z.string(),
  endsAt: z.string(),
  allDay: z.boolean(),
  categoryId: z.string().nullable(),
  classroomId: z.string().nullable(),
})
export type CalendarEventItem = z.infer<typeof calendarEventItemSchema>

export const calendarEventsResponseSchema = z.object({
  items: z.array(calendarEventItemSchema),
})
export type CalendarEventsResponse = z.infer<typeof calendarEventsResponseSchema>

/**
 * Types a teacher may author by hand. `GOOGLE` is reserved for events mirrored
 * in from a connected Google Calendar by the sync worker, so it is excluded
 * from the create/update surface.
 */
export const USER_CALENDAR_EVENT_TYPES = ['LESSON', 'MEETING', 'PERSONAL', 'OTHER'] as const
export type UserCalendarEventType = (typeof USER_CALENDAR_EVENT_TYPES)[number]

export const createCalendarEventSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(2000).nullish(),
    location: z.string().trim().max(300).nullish(),
    type: z.enum(USER_CALENDAR_EVENT_TYPES).default('OTHER'),
    startsAt: isoDateTime,
    endsAt: isoDateTime,
    allDay: z.boolean().default(false),
    categoryId: z.string().min(1).nullish(),
  })
  .strict()
export type CreateCalendarEventInput = z.infer<typeof createCalendarEventSchema>

export const updateCalendarEventSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(2000).nullish(),
    location: z.string().trim().max(300).nullish(),
    type: z.enum(USER_CALENDAR_EVENT_TYPES).optional(),
    startsAt: isoDateTime.optional(),
    endsAt: isoDateTime.optional(),
    allDay: z.boolean().optional(),
    categoryId: z.string().min(1).nullish(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'No fields to update' })
export type UpdateCalendarEventInput = z.infer<typeof updateCalendarEventSchema>
