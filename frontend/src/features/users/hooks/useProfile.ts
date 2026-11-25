'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ProfileResponse } from '@app/types'
import { api, call } from '@/lib/api/client'
import { qk } from '@/lib/query/keys'

export function useProfile() {
  return useQuery({
    queryKey: qk.profile(),
    queryFn: async (): Promise<ProfileResponse> =>
      call(api.GET('/users/me/profile', {})),
  })
}

export function useUpdateProfile(options: { silentError?: boolean } = {}) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (patch: Record<string, unknown>): Promise<ProfileResponse> =>
      call(api.PATCH('/users/me/profile', { body: patch })),
    meta: { silentError: options.silentError ?? false },
    onSuccess: (data) => {
      queryClient.setQueryData(qk.profile(), data)
      void queryClient.invalidateQueries({ queryKey: qk.me() })
    },
  })
}

export function useCompleteOnboarding() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (): Promise<ProfileResponse> =>
      call(api.PATCH('/users/me/profile/complete-onboarding', {})),
    onSuccess: (data) => {
      queryClient.setQueryData(qk.profile(), data)
    },
  })
}
