'use client'

import { useInfiniteQuery } from '@tanstack/react-query'
import type { Classroom, Paginated } from '@app/types'
import { api, call } from '@/lib/api/client'
import { qk } from '@/lib/query/keys'
import { toPage } from '@/features/_shared/pagination'

/**
 * CANONICAL PATTERN — cursor-paginated infinite list.
 *
 * Copy this file when you need an infinite-scrolling list off a classroom-domain
 * endpoint. Those return `{ data, pageInfo: { nextCursor } }`; we normalize to
 * the frontend `Paginated<T>` contract (`{ items, pageInfo: { nextCursor, hasMore } }`)
 * with `toPage` so UI code (and `getFromCacheList`) can rely on a single shape.
 *
 * Things to notice:
 *   - The query key includes the filter params so distinct filters cache
 *     separately. `qk.classrooms.list(params)` is already a tuple.
 *   - `initialPageParam` is `null` (matches backend's first-page sentinel);
 *     `getNextPageParam` reads `pageInfo.nextCursor`.
 *   - The fetch fn calls `api.GET` and unwraps via `call` — that throws
 *     on non-2xx, which lets TanStack's onError fire and Sonner show.
 *   - No `enabled: !!session` guard: the (app) layout gates rendering on
 *     auth, so hooks below it can assume a session.
 */
export interface UseClassroomsParams {
  search?: string
  archived?: boolean
  pageSize?: number
}

export function useClassrooms(params: UseClassroomsParams = {}) {
  return useInfiniteQuery({
    queryKey: qk.classrooms.list(params),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<Paginated<Classroom>> => {
      const query: Record<string, unknown> = {}
      if (params.search) query.q = params.search
      if (params.archived !== undefined) query.archived = params.archived
      if (params.pageSize) query.limit = params.pageSize
      if (pageParam) query.cursor = pageParam
      return toPage(await call(api.GET('/classrooms', { params: { query } })))
    },
    getNextPageParam: (lastPage) => lastPage.pageInfo.nextCursor,
  })
}
