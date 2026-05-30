'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { AttendanceRoster, AttendanceStatus } from '@app/types'
import { api, call } from '@/lib/api/client'
import { qk } from '@/lib/query/keys'

export interface AttendanceEntryInput {
  studentId: string
  status: AttendanceStatus
  note?: string | null
}

export function useAttendanceRoster(classroomId: string | undefined, date: string) {
  return useQuery({
    queryKey: classroomId
      ? qk.classrooms.attendance(classroomId, date)
      : qk.classrooms.attendance('__noop__', date),
    enabled: Boolean(classroomId && date),
    queryFn: async (): Promise<AttendanceRoster> =>
      call(
        api.GET('/classrooms/{id}/attendance', {
          params: { path: { id: classroomId! }, query: { date } },
        }),
      ),
  })
}

/** Optimistic bulk/one-tap attendance upsert for a given date. */
export function useUpsertAttendance(classroomId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { date: string; entries: AttendanceEntryInput[] }) =>
      call(
        api.POST('/classrooms/{id}/attendance', {
          params: { path: { id: classroomId } },
          body: { date: vars.date, entries: vars.entries },
        }),
      ),
    onMutate: async (vars) => {
      const key = qk.classrooms.attendance(classroomId, vars.date)
      await qc.cancelQueries({ queryKey: key })
      const previous = qc.getQueryData<AttendanceRoster>(key)
      if (previous) {
        const byId = new Map(vars.entries.map((e) => [e.studentId, e]))
        qc.setQueryData<AttendanceRoster>(key, {
          ...previous,
          roster: previous.roster.map((r) => {
            const e = byId.get(r.studentId)
            return e ? { ...r, status: e.status, note: e.note ?? r.note } : r
          }),
        })
      }
      return { previous, date: vars.date }
    },
    onError: (_e, vars, ctx) => {
      if (ctx?.previous)
        qc.setQueryData(qk.classrooms.attendance(classroomId, vars.date), ctx.previous)
    },
    onSettled: (_data, _e, vars) => {
      void qc.invalidateQueries({ queryKey: qk.classrooms.attendance(classroomId, vars.date) })
      void qc.invalidateQueries({ queryKey: ['classrooms', 'attendance-month', classroomId] })
      void qc.invalidateQueries({ queryKey: ['classrooms', 'risk-scores', classroomId] })
    },
  })
}

export interface DayAttendance {
  date: string
  present: number
  total: number
  rate: number | null
}

/** Weekday dates (Mon–Fri) of a `YYYY-MM` month. */
function weekdaysOfMonth(month: string): string[] {
  const [y, m] = month.split('-').map(Number)
  if (!y || !m) return []
  const out: string[] = []
  const last = new Date(y, m, 0).getDate()
  for (let day = 1; day <= last; day += 1) {
    const d = new Date(y, m - 1, day)
    const wd = d.getDay()
    if (wd === 0 || wd === 6) continue
    out.push(`${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`)
  }
  return out
}

/**
 * Monthly attendance heat-map data. No backend aggregate endpoint exists, so we
 * fan out one cached roster GET per school-day (~22/month) and compute the
 * present-rate. React Query caches each underlying roster too.
 */
export function useMonthlyAttendance(classroomId: string | undefined, month: string) {
  return useQuery({
    queryKey: classroomId
      ? qk.classrooms.attendanceMonth(classroomId, month)
      : qk.classrooms.attendanceMonth('__noop__', month),
    enabled: Boolean(classroomId && month),
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Record<string, DayAttendance>> => {
      const dates = weekdaysOfMonth(month)
      const results = await Promise.all(
        dates.map(async (date) => {
          const roster = await call(
            api.GET('/classrooms/{id}/attendance', {
              params: { path: { id: classroomId! }, query: { date } },
            }),
          )
          const recorded = roster.roster.filter((r) => r.status !== null)
          const present = recorded.filter(
            (r) => r.status === 'PRESENT' || r.status === 'LATE',
          ).length
          const total = recorded.length
          return [date, { date, present, total, rate: total ? present / total : null }] as const
        }),
      )
      return Object.fromEntries(results)
    },
  })
}
