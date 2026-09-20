import type { CalendarEventItem } from '@app/types'

/**
 * Calendar categories. Each is a soft tint with a 3px bar of its hue and a
 * legend dot; the title stays ink, so it reads on any tint. Lessons wear the
 * app's indigo, meetings plum, personal time green; Google's read-only
 * events amber; the rest neutral.
 */
export type CategoryTone = 'lesson' | 'meeting' | 'personal' | 'google' | 'other'

export interface CalendarCategory {
  key: CalendarEventItem['type']
  /** i18n key under the `calendar.type` namespace. */
  labelKey: string
  tone: CategoryTone
}

export const CALENDAR_CATEGORIES: CalendarCategory[] = [
  { key: 'LESSON', labelKey: 'LESSON', tone: 'lesson' },
  { key: 'MEETING', labelKey: 'MEETING', tone: 'meeting' },
  { key: 'PERSONAL', labelKey: 'PERSONAL', tone: 'personal' },
  { key: 'GOOGLE', labelKey: 'GOOGLE', tone: 'google' },
  { key: 'OTHER', labelKey: 'OTHER', tone: 'other' },
]

const CATEGORY_BY_KEY: Record<string, CalendarCategory> = Object.fromEntries(
  CALENDAR_CATEGORIES.map((c) => [c.key, c]),
)

export function categoryFor(type: CalendarEventItem['type']): CalendarCategory {
  return CATEGORY_BY_KEY[type] ?? CATEGORY_BY_KEY.OTHER!
}

/** The tone an event block wears (`data-tone` on `.ua-ev`). */
export function eventTone(event: Pick<CalendarEventItem, 'type'>): CategoryTone {
  return categoryFor(event.type).tone
}

export function dayKey(d: Date): string {
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function groupEventsByDay(events: CalendarEventItem[]): Map<string, CalendarEventItem[]> {
  const map = new Map<string, CalendarEventItem[]>()
  for (const event of events) {
    const key = dayKey(new Date(event.startsAt))
    const list = map.get(key)
    if (list) list.push(event)
    else map.set(key, [event])
  }
  for (const list of map.values()) {
    list.sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
  }
  return map
}
