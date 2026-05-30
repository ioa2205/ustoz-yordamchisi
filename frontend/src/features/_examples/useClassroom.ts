'use client'

import { useQuery } from '@tanstack/react-query'
import type { Classroom } from '@app/types'
import { api, call } from '@/lib/api/client'
import { qk } from '@/lib/query/keys'

/**
 * CANONICAL PATTERN — single-resource read.
 *
 * Copy this when fetching one entity by id. The hook is intentionally
 * trivial: ID in, query out. Composition (combining classroom + students +
 * dashboard data) belongs in the page, not the hook.
 */
export function useClassroom(id: string | undefined) {
  return useQuery({
    queryKey: id ? qk.classrooms.detail(id) : qk.classrooms.detail('__noop__'),
    enabled: Boolean(id),
    queryFn: async (): Promise<Classroom> =>
      call(api.GET('/classrooms/{id}', { params: { path: { id: id! } } })),
  })
}
