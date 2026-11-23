'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  CalendarEventCreateInput,
  CalendarEventItem,
  CalendarEventsResponse,
  CalendarEventUpdateInput,
  CalendarSeriesCreateInput,
  CalendarSeriesCreateResponse,
  CalendarSeriesUpdateInput,
  CalendarSeriesUpdateResponse,
} from '@app/types'
import { api, call } from '@/lib/api/client'
import { qk } from '@/lib/query/keys'

export function useCalendarEvents(
  params: { from: string; to: string; type?: string; limit?: number },
  options?: { enabled?: boolean | undefined },
) {
  return useQuery({
    queryKey: qk.calendar.events(params),
    enabled: options?.enabled ?? true,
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
  return useMutation<
    CalendarEventItem,
    Error,
    { id: string; patch: CalendarEventUpdateInput },
    { previous: Array<[readonly unknown[], CalendarEventsResponse | undefined]> }
  >({
    mutationFn: async ({ id, patch }) =>
      call(api.PATCH('/calendar/events/{id}', { params: { path: { id } }, body: patch })),
    // Optimistically move/resize the event in every cached calendar window so a
    // drag lands instantly instead of snapping back until the PATCH resolves.
    onMutate: async ({ id, patch }) => {
      await queryClient.cancelQueries({ queryKey: ['calendar', 'events'] })
      const previous = queryClient.getQueriesData<CalendarEventsResponse>({
        queryKey: ['calendar', 'events'],
      })
      for (const [key, data] of previous) {
        if (!data) continue
        queryClient.setQueryData<CalendarEventsResponse>(key, {
          ...data,
          items: data.items.map((item) =>
            item.id === id
              ? {
                  ...item,
                  ...patch,
                  ...(patch.lessonPlanId === null ? { lessonPlan: null } : {}),
                }
              : item,
          ),
        })
      }
      return { previous }
    },
    onError: (_err, _vars, ctx) => {
      // Roll back to the exact snapshots taken in onMutate.
      ctx?.previous.forEach(([key, data]) => queryClient.setQueryData(key, data))
    },
    onSettled: () => invalidateCalendar(queryClient),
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

export function useCreateCalendarSeries() {
  const queryClient = useQueryClient()
  return useMutation<CalendarSeriesCreateResponse, Error, CalendarSeriesCreateInput>({
    mutationFn: async (body) => call(api.POST('/calendar/series', { body })),
    onSuccess: () => invalidateCalendar(queryClient),
  })
}

export function useUpdateCalendarSeries() {
  const queryClient = useQueryClient()
  return useMutation<
    CalendarSeriesUpdateResponse,
    Error,
    { seriesId: string; patch: CalendarSeriesUpdateInput; from?: string | undefined }
  >({
    mutationFn: async ({ seriesId, patch, from }) =>
      call(
        api.PATCH('/calendar/series/{seriesId}', {
          params: { path: { seriesId }, ...(from ? { query: { from } } : {}) },
          body: patch,
        }),
      ),
    onSuccess: () => invalidateCalendar(queryClient),
  })
}

export function useDeleteCalendarSeries() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, { seriesId: string; from?: string | undefined }>({
    mutationFn: async ({ seriesId, from }) => {
      await call(
        api.DELETE('/calendar/series/{seriesId}', {
          params: { path: { seriesId }, ...(from ? { query: { from } } : {}) },
        }),
      )
    },
    onSuccess: () => invalidateCalendar(queryClient),
  })
}
