'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { NotificationItem, NotificationListResponse } from '@app/types'
import { api, call } from '../api/client'
import { qk } from '../query/keys'

export interface NotificationsListParams {
  unreadOnly?: boolean
  limit?: number
}

export function useNotifications(
  params: NotificationsListParams = {},
  options: { enabled?: boolean } = {},
) {
  return useQuery<NotificationListResponse>({
    queryKey: qk.notifications.list(params),
    enabled: options.enabled ?? true,
    queryFn: async () => {
      const query: Record<string, string | boolean | number> = {}
      if (params.unreadOnly) query.unreadOnly = true
      if (params.limit !== undefined) query.limit = params.limit
      return call(
        api.GET('/notifications', {
          params: { query },
        }) as unknown as Promise<{
          data?: NotificationListResponse
          error?: unknown
          response: Response
        }>,
      )
    },
    staleTime: 30_000,
  })
}

export function useUnreadNotificationsCount() {
  return useQuery<{ count: number }>({
    queryKey: ['notifications', 'unread-count'],
    queryFn: async () =>
      call(
        api.GET('/notifications/unread-count') as unknown as Promise<{
          data?: { count: number }
          error?: unknown
          response: Response
        }>,
      ),
    staleTime: 30_000,
    refetchInterval: 60_000,
  })
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient()
  return useMutation<NotificationItem, Error, { id: string }>({
    mutationFn: async ({ id }) =>
      call(
        api.PATCH('/notifications/{id}/read', {
          params: { path: { id } },
        }) as unknown as Promise<{
          data?: NotificationItem
          error?: unknown
          response: Response
        }>,
      ),
    // The whole family: `qk.notifications.list()` is keyed `[…, null]`, which
    // never matches a list fetched with params, so it left the panel stale.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  })
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient()
  return useMutation<{ updated: number }, Error, void>({
    mutationFn: async () =>
      call(
        api.POST('/notifications/read-all') as unknown as Promise<{
          data?: { updated: number }
          error?: unknown
          response: Response
        }>,
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  })
}
