'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api, call } from '@/lib/api/client'
import { qk } from '@/lib/query/keys'

interface FavoritesCache {
  pages: Array<{ items: Array<{ id: string; isFavorite: boolean }> }>
}

/**
 * CANONICAL PATTERN — optimistic mutation with rollback.
 *
 * The user clicks ☆ → we flip it in-cache instantly; the network call goes
 * out in the background. If it fails, `onError` rolls back to the snapshot
 * captured in `onMutate`. Always `invalidateQueries` in `onSettled` so the
 * eventual server state wins.
 *
 * Use when:
 *   - The UI feels broken if you wait for the round-trip (rating, toggling).
 *   - You can construct the post-state deterministically client-side.
 *
 * Don't use when:
 *   - The server computes derived state you can't predict (use pessimistic).
 *   - A failure is destructive (deletes — confirm + pessimistic).
 */
export function useFavoriteToggle() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      type,
      itemId,
      current,
    }: {
      type: string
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
    onMutate: async ({ itemId, current }) => {
      await queryClient.cancelQueries({ queryKey: qk.library.list() })
      const previous = queryClient.getQueriesData<FavoritesCache>({ queryKey: qk.library.list() })
      previous.forEach(([key, value]) => {
        if (!value) return
        const next: FavoritesCache = {
          ...value,
          pages: value.pages.map((page) => ({
            ...page,
            items: page.items.map((it) =>
              it.id === itemId ? { ...it, isFavorite: !current } : it,
            ),
          })),
        }
        queryClient.setQueryData(key, next)
      })
      return { previous }
    },
    onError: (_err, _vars, ctx) => {
      ctx?.previous.forEach(([key, value]) => queryClient.setQueryData(key, value))
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: qk.library.list() })
      void queryClient.invalidateQueries({ queryKey: qk.library.favorites() })
    },
  })
}
