'use client'

import { useInfiniteQuery } from '@tanstack/react-query'
import type { Paginated } from '@app/types'
import { api, call } from '@/lib/api/client'
import { qk } from '@/lib/query/keys'

export function useCommunityPosts(params: Record<string, unknown> = {}) {
  return useInfiniteQuery({
    queryKey: qk.community.posts(params),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<Paginated<Record<string, unknown>>> => {
      const query: Record<string, unknown> = { ...params }
      if (pageParam) query.cursor = pageParam
      return call(api.GET('/community/posts', { params: { query } }))
    },
    getNextPageParam: (last) => last.pageInfo.nextCursor,
  })
}
