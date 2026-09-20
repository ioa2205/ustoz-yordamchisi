'use client'

import { useMemo, useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import type { CalendarEventItem, Paginated, RiskLevel, RiskScore } from '@app/types'
import { api, call } from '@/lib/api/client'
import { initialsOf } from '@/lib/initials'
import { toPage } from '@/features/_shared/pagination'
import { useCalendarEvents } from '@/features/calendar/hooks'

/**
 * A class's latest risk rows, as Today reads them. The key sits under the
 * interventions board's `['classrooms', 'risk-scores', id]` prefix (so a
 * recompute there refreshes this too) but ends in its own segment, because
 * that board caches an *infinite* query and the two shapes must never share
 * an entry.
 */
export function riskDigestQuery(id: string) {
  return {
    queryKey: ['classrooms', 'risk-scores', id, 'dashboard'] as const,
    queryFn: async (): Promise<Paginated<RiskScore>> =>
      toPage(
        await call(
          api.GET('/classrooms/{id}/risk-scores', {
            params: { path: { id }, query: { limit: 100 } },
          }),
        ),
      ),
    staleTime: 5 * 60_000,
  }
}

const FLAGGED: ReadonlySet<RiskLevel> = new Set<RiskLevel>(['HIGH', 'CRITICAL'])

/** Each pupil's newest row only (rows are history, one per recompute). */
export function latestPerStudent(scores: readonly RiskScore[]): RiskScore[] {
  const latest = new Map<string, RiskScore>()
  for (const score of [...scores].sort((a, b) => Date.parse(b.computedAt) - Date.parse(a.computedAt))) {
    if (!latest.has(score.studentId)) latest.set(score.studentId, score)
  }
  return [...latest.values()]
}

export const isFlagged = (score: RiskScore) => FLAGGED.has(score.level ?? score.riskLevel)

export interface ClassAttention {
  /** Pupils whose latest risk is HIGH or CRITICAL. */
  flagged: number
  /** Pupils with any risk score at all; 0 means risk was never computed. */
  scored: number
}

/** How many pupils need attention in each class; `undefined` while loading. */
export function useClassAttention(ids: readonly string[]): Map<string, ClassAttention | undefined> {
  const results = useQueries({ queries: ids.map((id) => riskDigestQuery(id)) })
  const version = results.map((result) => result.dataUpdatedAt).join(':')
  return useMemo(() => {
    const map = new Map<string, ClassAttention | undefined>()
    ids.forEach((id, index) => {
      const data = results[index]?.data
      if (!data) {
        map.set(id, undefined)
        return
      }
      const latest = latestPerStudent(data.items)
      map.set(id, { flagged: latest.filter(isFlagged).length, scored: latest.length })
    })
    return map
    // `results` is a fresh array every render; `version` tracks its data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids.join('|'), version])
}

const WINDOW_DAYS = 14

/**
 * The next lesson of every class in the coming two weeks, from one calendar
 * request. A lesson under way still counts as "next" until it ends.
 */
export function useUpcomingLessons(): {
  status: 'loading' | 'error' | 'ready'
  byClass: Map<string, CalendarEventItem>
  refetch: () => void
} {
  // Fixed for the page's life, so the request (and its cache key) is stable.
  const [range] = useState(() => {
    const from = new Date()
    from.setMinutes(0, 0, 0)
    const to = new Date(from.getTime() + WINDOW_DAYS * 86_400_000)
    return { from: from.toISOString(), to: to.toISOString() }
  })
  const query = useCalendarEvents(range)

  const byClass = useMemo(() => {
    const now = Date.now()
    const map = new Map<string, CalendarEventItem>()
    const sorted = [...(query.data?.items ?? [])]
      .filter((event) => event.classroomId && !event.allDay && Date.parse(event.endsAt) > now)
      .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
    // Lessons first; any other entry tied to the class only if it has none.
    for (const event of sorted) {
      const id = event.classroomId!
      const seen = map.get(id)
      if (!seen || (seen.type !== 'LESSON' && event.type === 'LESSON')) map.set(id, event)
    }
    return map
  }, [query.data])

  return {
    status: query.isError ? 'error' : query.isLoading ? 'loading' : 'ready',
    byClass,
    refetch: () => void query.refetch(),
  }
}

/**
 * The class's short mark for its plate: "9-A" → "9A", "10 B" → "10B";
 * otherwise the grade, otherwise initials.
 */
export function classMark(name: string, gradeLevel?: string | null): string {
  const match = /^\s*(\d{1,2})\s*[-–]?\s*([A-Za-zА-Яа-яЁё]{1,2})?(?![A-Za-zА-Яа-яЁё])/.exec(name)
  if (match) return `${match[1]}${(match[2] ?? '').toUpperCase()}`
  if (gradeLevel && /^\d{1,2}$/.test(gradeLevel.trim())) return gradeLevel.trim()
  return initialsOf(name) || '·'
}

/** A classroom event's topic: the title after "9-A — ", if it names one. */
export function eventTopic(title: string, className: string): string | null {
  const text = title.trim()
  const parts = text.split(/\s+[—–|-]\s+/)
  if (parts.length > 1) {
    const head = parts[0]!.toLowerCase()
    if (head.includes(className.toLowerCase()) || className.toLowerCase().includes(head)) {
      return parts.slice(1).join(' — ') || null
    }
  }
  return text.toLowerCase() === className.toLowerCase() ? null : text
}

/** The school year a date falls in: Sept–Aug, "2026–2027". */
export function schoolYearOf(date: Date = new Date()): string {
  const start = date.getMonth() >= 7 ? date.getFullYear() : date.getFullYear() - 1
  return `${start}–${start + 1}`
}
