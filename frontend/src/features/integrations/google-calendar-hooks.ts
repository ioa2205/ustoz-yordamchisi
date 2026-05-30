'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { GoogleCalendarStatus } from '@app/types'
import { api, call } from '@/lib/api/client'

const STATUS_KEY = ['integrations', 'google-calendar', 'status'] as const

export function useGoogleCalendarStatus() {
  return useQuery<GoogleCalendarStatus>({
    queryKey: STATUS_KEY,
    queryFn: async () => call(api.GET('/integrations/google-calendar/status')),
    staleTime: 15_000,
  })
}

/** Fetches the OAuth URL then sends the browser to Google's consent screen. */
export function useConnectGoogleCalendar() {
  return useMutation<{ authUrl: string }, Error, void>({
    mutationFn: async () => call(api.GET('/integrations/google-calendar/auth-url')),
    onSuccess: (data) => {
      if (data.authUrl) window.location.assign(data.authUrl)
    },
  })
}

export function useSyncGoogleCalendar() {
  const queryClient = useQueryClient()
  return useMutation<{ jobId: string }, Error, void>({
    mutationFn: async () => call(api.POST('/integrations/google-calendar/sync')),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: STATUS_KEY })
      queryClient.invalidateQueries({ queryKey: ['calendar', 'events'] })
    },
  })
}

export function useDisconnectGoogleCalendar() {
  const queryClient = useQueryClient()
  return useMutation<{ status: string }, Error, void>({
    mutationFn: async () => call(api.DELETE('/integrations/google-calendar')),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: STATUS_KEY }),
  })
}
