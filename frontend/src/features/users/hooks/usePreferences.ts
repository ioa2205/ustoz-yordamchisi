'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { PreferencesResponse } from '@app/types'
import type { PreferencesResponse as Preferences } from '@app/zod-schemas/users'
import { api, call } from '@/lib/api/client'
import { qk } from '@/lib/query/keys'

export function usePreferences() {
  return useQuery({
    queryKey: qk.preferences(),
    queryFn: async (): Promise<PreferencesResponse> =>
      call(api.GET('/users/me/preferences', {})),
  })
}

export function useUpdatePreferences() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (patch: Record<string, unknown>): Promise<PreferencesResponse> =>
      call(api.PATCH('/users/me/preferences', { body: patch })),
    onSuccess: (data) => {
      queryClient.setQueryData(qk.preferences(), data)
    },
  })
}

export type PreferenceGroup = 'emailNotifications' | 'pushNotifications'

/**
 * One notification switch, saved the moment it flips. The cache takes the new
 * value first so the switch never waits on the network; a failure puts the
 * old value back (and the global handler says so).
 */
export function useTogglePreference() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ group, key, value }: { group: PreferenceGroup; key: string; value: boolean }) =>
      call(api.PATCH('/users/me/preferences', { body: { [group]: { [key]: value } } })) as Promise<unknown> as Promise<Preferences>,
    onMutate: async ({ group, key, value }) => {
      await queryClient.cancelQueries({ queryKey: qk.preferences() })
      // The OpenAPI stub types preferences loosely; the zod shape is the real one.
      const previous = queryClient.getQueryData<Preferences>(qk.preferences())
      if (previous) {
        const current = (previous[group] ?? {}) as Record<string, unknown>
        queryClient.setQueryData<Preferences>(qk.preferences(), {
          ...previous,
          [group]: { ...current, [key]: value },
        })
      }
      return { previous }
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(qk.preferences(), context.previous)
    },
    onSuccess: (data) => {
      queryClient.setQueryData(qk.preferences(), data)
    },
  })
}
