'use client'

import { useMemo } from 'react'
import { useQueries } from '@tanstack/react-query'
import { riskDigestQuery } from '@/features/classrooms/class-pulse'
import { pickAttention, type AttentionStudent, type DashboardClassroom, type WidgetStatus } from '@/components/dashboard/model'

// Risk is scored per class, so this is one request per class. Capped: a teacher
// with more classes than this still sees their most at-risk students here, and
// the full picture is one click away on the support-plans board.
const MAX_CLASSES = 6

export interface AttentionState {
  status: WidgetStatus
  students: AttentionStudent[]
  retry: () => void
}

/**
 * Students whose latest risk score is HIGH or CRITICAL, across the teacher's
 * classes (see `riskDigestQuery` for why the key is shaped as it is).
 */
export function useAttention(
  classrooms: readonly DashboardClassroom[],
  classroomsStatus: WidgetStatus,
): AttentionState {
  const ids = classrooms.slice(0, MAX_CLASSES).map((classroom) => classroom.id)

  const results = useQueries({ queries: ids.map((id) => riskDigestQuery(id)) })

  const byId = useMemo(
    () => new Map(classrooms.map((classroom) => [classroom.id, classroom])),
    [classrooms],
  )
  const settled = results.every((result) => !result.isLoading)
  // One string that changes whenever any class's data does: a fixed-size
  // dependency for the memo below, since the number of queries varies.
  const version = results.map((result) => result.dataUpdatedAt).join(':')
  const students = useMemo(
    () =>
      settled
        ? pickAttention(
            results.flatMap((result) => result.data?.items ?? []),
            byId,
          )
        : [],
    // `results` is a fresh array every render; `version` tracks its data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [settled, byId, version],
  )

  let status: WidgetStatus = 'ready'
  if (classroomsStatus !== 'ready') status = classroomsStatus
  else if (!settled) status = 'loading'
  else if (results.length > 0 && results.every((result) => result.isError)) status = 'error'

  return {
    status,
    students,
    retry: () => {
      for (const result of results) if (result.isError) void result.refetch()
    },
  }
}
