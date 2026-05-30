import type { CalendarEventItem } from '@app/types'

export const EVENT_TYPE_CLASS: Record<string, string> = {
  LESSON: 'bg-accent-100 text-accent-900 border-accent-300',
  MEETING: 'bg-info/15 text-info border-info/40',
  PERSONAL: 'bg-success/15 text-success border-success/40',
  OTHER: 'bg-muted text-foreground border-border',
  GOOGLE: 'bg-warning/15 text-warning border-warning/40',
}

export function eventClass(event: Pick<CalendarEventItem, 'type'>): string {
  return EVENT_TYPE_CLASS[event.type] ?? EVENT_TYPE_CLASS.OTHER!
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
