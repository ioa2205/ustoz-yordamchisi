'use client'

import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { Paginated } from '@app/types'
import { api, call } from '@/lib/api/client'
import { qk } from '@/lib/query/keys'
import { nextCursorParam } from '@/features/_shared/pagination'

export type LibraryItemType = 'LESSON_PLAN' | 'RESOURCE' | 'PRESENTATION' | 'QUIZ'

export interface UseLibraryParams {
  q?: string | undefined
  type?: LibraryItemType | undefined
  subject?: string | undefined
  gradeLevel?: string | undefined
  tags?: string[] | undefined
  favoritesOnly?: boolean | undefined
}

interface LibraryPage {
  items: Array<{ id: string; type: string; isFavorite?: boolean; [k: string]: unknown }>
  pageInfo: { nextCursor: string | null; hasMore: boolean }
}

interface FavoritesCache {
  pages: LibraryPage[]
}

export function useLibrary(params: UseLibraryParams = {}) {
  return useInfiniteQuery({
    queryKey: qk.library.list(params),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<Paginated<Record<string, unknown>>> => {
      const query: Record<string, unknown> = {}
      if (params.q) query.q = params.q
      if (params.type) query.type = params.type
      if (params.subject) query.subject = params.subject
      if (params.gradeLevel) query.gradeLevel = params.gradeLevel
      if (params.tags?.length) query.tags = params.tags.join(',')
      if (params.favoritesOnly) query.favoritesOnly = true
      if (pageParam) query.cursor = pageParam
      return call(api.GET('/library', { params: { query } }))
    },
    getNextPageParam: (last) => nextCursorParam(last),
  })
}

export function useFavoriteToggle() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      type,
      itemId,
      current,
    }: {
      type: LibraryItemType
      itemId: string
      current: boolean
    }) => {
      if (current) {
        return call(
          api.DELETE('/library/favorite/{type}/{itemId}', {
            params: { path: { type, itemId } },
          }),
        )
      }
      return call(api.POST('/library/favorites', { body: { type, itemId } }))
    },
    onMutate: async ({ itemId, current }) => {
      // Prefix match every cached library list (lists are keyed by filter
      // combo so there are typically several alive at once).
      await queryClient.cancelQueries({ queryKey: ['library', 'list'] })
      const previous = queryClient.getQueriesData<FavoritesCache>({
        queryKey: ['library', 'list'],
      })
      previous.forEach(([key, value]) => {
        if (!value) return
        queryClient.setQueryData(key, {
          ...value,
          pages: value.pages.map((page) => ({
            ...page,
            items: page.items.map((it) =>
              it.id === itemId ? { ...it, isFavorite: !current } : it,
            ),
          })),
        })
      })
      return { previous }
    },
    onError: (_e, _v, ctx) => {
      ctx?.previous.forEach(([key, value]) => queryClient.setQueryData(key, value))
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['library', 'list'] })
      void queryClient.invalidateQueries({ queryKey: qk.library.favorites() })
    },
  })
}
