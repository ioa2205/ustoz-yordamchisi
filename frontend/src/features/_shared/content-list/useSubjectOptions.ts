'use client'

import { useMemo } from 'react'
import { useClassrooms } from '@/features/classrooms/hooks'

/**
 * The subjects this teacher actually teaches, from their classes — the filter
 * matches the stored subject exactly, so a fixed English list ("Mathematics")
 * never found an Uzbek plan ("Matematika"). The current value is kept even if
 * no class carries it any more.
 */
export function useSubjectOptions(current?: string): string[] {
  const classrooms = useClassrooms({ archived: false, pageSize: 50 })
  return useMemo(() => {
    const seen = new Map<string, string>()
    for (const page of classrooms.data?.pages ?? []) {
      for (const room of page.items ?? []) {
        const subject = typeof room.subject === 'string' ? room.subject.trim() : ''
        if (subject && !seen.has(subject.toLowerCase())) seen.set(subject.toLowerCase(), subject)
      }
    }
    if (current && !seen.has(current.toLowerCase())) seen.set(current.toLowerCase(), current)
    return [...seen.values()].sort((a, b) => a.localeCompare(b))
  }, [classrooms.data, current])
}
