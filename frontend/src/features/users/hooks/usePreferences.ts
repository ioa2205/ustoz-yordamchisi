'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { PreferencesResponse } from '@app/types'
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
