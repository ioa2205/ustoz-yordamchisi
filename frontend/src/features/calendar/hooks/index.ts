'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  CalendarEventCreateInput,
  CalendarEventItem,
  CalendarEventsResponse,
  CalendarEventUpdateInput,
} from '@app/types'
import { api, call } from '@/lib/api/client'
import { qk } from '@/lib/query/keys'

export function useCalendarEvents(params: { from: string; to: string; type?: string; limit?: number }) {
  return useQuery({
    queryKey: qk.calendar.events(params),
    queryFn: async (): Promise<CalendarEventsResponse> => {
      return call(
        api.GET('/calendar/events', { params: { query: params as Record<string, unknown> } }) as unknown as Promise<{
          data?: CalendarEventsResponse
          error?: unknown
          response: Response
        }>,
      )
    },
    staleTime: 60_000,
  })
}

function invalidateCalendar(queryClient: ReturnType<typeof useQueryClient>) {
  return queryClient.invalidateQueries({ queryKey: ['calendar', 'events'] })
}

export function useCreateCalendarEvent() {
  const queryClient = useQueryClient()
  return useMutation<CalendarEventItem, Error, CalendarEventCreateInput>({
    mutationFn: async (body) => call(api.POST('/calendar/events', { body })),
    onSuccess: () => invalidateCalendar(queryClient),
  })
}

export function useUpdateCalendarEvent() {
  const queryClient = useQueryClient()
  return useMutation<CalendarEventItem, Error, { id: string; patch: CalendarEventUpdateInput }>({
    mutationFn: async ({ id, patch }) =>
      call(api.PATCH('/calendar/events/{id}', { params: { path: { id } }, body: patch })),
    onSuccess: () => invalidateCalendar(queryClient),
  })
}

export function useDeleteCalendarEvent() {
  const queryClient = useQueryClient()
  return useMutation<{ status: string }, Error, { id: string }>({
    mutationFn: async ({ id }) =>
      call(api.DELETE('/calendar/events/{id}', { params: { path: { id } } })),
    onSuccess: () => invalidateCalendar(queryClient),
  })
}
