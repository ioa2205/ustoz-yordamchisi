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

/** Each kind's own list query prefix (see `qk.lessons.list` etc.). */
const TYPE_LIST: Record<LibraryItemType, string> = {
  LESSON_PLAN: 'lessons',
  RESOURCE: 'resources',
  PRESENTATION: 'presentations',
  QUIZ: 'quizzes',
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
      return call(api.POST('/library/favorite', { body: { type, itemId } }))
    },
    onMutate: async ({ type, itemId, current }) => {
      // Prefix match every cached list the item can appear in: the library's
      // (keyed by filter combo, so several are alive at once) and its own
      // kind's list — the star on /lessons flips as fast as on /library.
      const prefixes = [['library', 'list'], [TYPE_LIST[type], 'list']]
      await Promise.all(prefixes.map((queryKey) => queryClient.cancelQueries({ queryKey })))
      const previous = prefixes.flatMap((queryKey) =>
        queryClient.getQueriesData<FavoritesCache>({ queryKey }),
      )
      previous.forEach(([key, value]) => {
        if (!value?.pages) return
        queryClient.setQueryData(key, {
          ...value,
          pages: value.pages.map((page) => ({
            ...page,
            items: (page.items ?? []).map((it) =>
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
    onSettled: (_data, _error, { type }) => {
      void queryClient.invalidateQueries({ queryKey: ['library', 'list'] })
      void queryClient.invalidateQueries({ queryKey: [TYPE_LIST[type], 'list'] })
      void queryClient.invalidateQueries({ queryKey: qk.library.favorites() })
    },
  })
}

export function useDeleteLibraryItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ type, id }: { type: LibraryItemType; id: string }) => {
      switch (type) {
        case 'LESSON_PLAN':
          return call(api.DELETE('/lessons/{id}', { params: { path: { id } } }))
        case 'PRESENTATION':
          return call(api.DELETE('/presentations/{id}', { params: { path: { id } } }))
        case 'QUIZ':
          return call(api.DELETE('/quizzes/{id}', { params: { path: { id } } }))
        case 'RESOURCE':
          return call(api.DELETE('/resources/{id}', { params: { path: { id } } }))
      }
    },
    onSuccess: (_data, { type }) => {
      void queryClient.invalidateQueries({ queryKey: [TYPE_LIST[type], 'list'] })
      void queryClient.invalidateQueries({ queryKey: ['library', 'list'] })
    },
  })
}
