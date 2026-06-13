import type { CalendarEventItem } from '@app/types'

/**
 * Daylight calendar categories (plan.md §2 — coral is reserved for AI, so events
 * never use it). Each category signals through a faint surface tint + a colored
 * left border + a legend dot, while the title text stays `text-foreground` so it
 * always clears AA regardless of the tint. `GOOGLE` is the read-only synced
 * category; the four authored types map to the indigo/teal/green/neutral hues.
 */
export interface CalendarCategory {
  key: CalendarEventItem['type']
  /** i18n key under the `calendar.type` namespace. */
  labelKey: string
  /** Chip styling for month/agenda/time-grid event blocks. */
  chipClass: string
  /** Solid swatch for the legend + agenda rail. */
  dotClass: string
}

export const CALENDAR_CATEGORIES: CalendarCategory[] = [
  {
    key: 'LESSON',
    labelKey: 'LESSON',
    chipClass:
      'border-l-accent-400 bg-accent-50 text-foreground dark:bg-accent-900/25',
    dotClass: 'bg-accent-500',
  },
  {
    key: 'MEETING',
    labelKey: 'MEETING',
    chipClass:
      'border-l-tertiary-400 bg-tertiary-50 text-foreground dark:bg-tertiary-900/25',
    dotClass: 'bg-tertiary-500',
  },
  {
    key: 'PERSONAL',
    labelKey: 'PERSONAL',
    chipClass: 'border-l-success bg-success/10 text-foreground',
    dotClass: 'bg-success',
  },
  {
    key: 'GOOGLE',
    labelKey: 'GOOGLE',
    chipClass: 'border-l-warning bg-warning/10 text-foreground',
    dotClass: 'bg-warning',
  },
  {
    key: 'OTHER',
    labelKey: 'OTHER',
    chipClass: 'border-l-border-strong bg-muted text-foreground',
    dotClass: 'bg-muted-foreground',
  },
]

const CATEGORY_BY_KEY: Record<string, CalendarCategory> = Object.fromEntries(
  CALENDAR_CATEGORIES.map((c) => [c.key, c]),
)

export function categoryFor(type: CalendarEventItem['type']): CalendarCategory {
  return CATEGORY_BY_KEY[type] ?? CATEGORY_BY_KEY.OTHER!
}

/** Chip class for an event block (shared border-l base lives at the call site). */
export function eventClass(event: Pick<CalendarEventItem, 'type'>): string {
  return categoryFor(event.type).chipClass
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
