'use client'

import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query'
import type {
  ScribeAudioUrl,
  ScribeBookmark,
  ScribeConsent,
  ScribeCreateSessionResponse,
  ScribeEndResult,
  ScribeSession,
  ScribeSessionsPage,
  ScribeSummaries,
  ScribeTranscriptChunk,
  ScribeTranscriptPage,
} from '@app/types'
import { api, call } from '@/lib/api/client'
import { qk } from '@/lib/query/keys'

export function useScribeSessions(params: Record<string, unknown> = {}) {
  return useInfiniteQuery({
    queryKey: qk.scribe.sessions(params),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<ScribeSessionsPage> => {
      const query: Record<string, unknown> = { ...params }
      if (pageParam) query.cursor = pageParam
      return call(api.GET('/scribe/sessions', { params: { query } }))
    },
    getNextPageParam: (last) => last.nextCursor,
  })
}

export function useScribeSession(id: string | undefined) {
  return useQuery({
    queryKey: ['scribe', 'session', id],
    enabled: Boolean(id),
    queryFn: async (): Promise<ScribeSession> =>
      call(api.GET('/scribe/sessions/{id}', { params: { path: { id: id! } } })),
  })
}

export function useCreateScribeSession() {
  return useMutation<
    ScribeCreateSessionResponse,
    Error,
    { consentVersion: string; classroomId?: string; linkedLessonPlanId?: string }
  >({
    mutationFn: async (body) => call(api.POST('/scribe/sessions', { body })),
  })
}

export function useCreateConsents() {
  return useMutation<
    ScribeConsent[],
    Error,
    {
      id: string
      body: { teacherConsent: true; ipAddress: string; userAgent: string; studentIds?: string[] }
    }
  >({
    mutationFn: async ({ id, body }) =>
      call(api.POST('/scribe/sessions/{id}/consents', { params: { path: { id } }, body })),
  })
}

export function useCreateBookmark() {
  return useMutation<ScribeBookmark, Error, { id: string; atSeconds: number; note?: string }>({
    mutationFn: async ({ id, atSeconds, note }) =>
      call(
        api.POST('/scribe/sessions/{id}/bookmarks', {
          params: { path: { id } },
          body: { atSeconds, ...(note ? { note } : {}) },
        }),
      ),
  })
}

export function useEndScribeSession() {
  return useMutation<ScribeEndResult, Error, { id: string }>({
    mutationFn: async ({ id }) =>
      call(api.POST('/scribe/sessions/{id}/end', { params: { path: { id } } })),
  })
}

/**
 * Polls the summaries endpoint, which 404s until both summary jobs land. We
 * map 404 → `null` (not an error) and keep polling while null.
 */
export function useSessionSummaries(id: string | undefined, enabled: boolean) {
  return useQuery<ScribeSummaries | null>({
    queryKey: ['scribe', 'summaries', id],
    enabled: Boolean(id) && enabled,
    refetchInterval: (query) => (query.state.data ? false : 4000),
    meta: { silentError: true },
    queryFn: async () => {
      const { data, response } = await api.GET('/scribe/sessions/{id}/summaries', {
        params: { path: { id: id! } },
      })
      if (response.status === 404) return null
      if (!response.ok) {
        const attached = (response as unknown as { __apiError?: unknown }).__apiError
        throw attached ?? new Error(`Summaries request failed: ${response.status}`)
      }
      return data ?? null
    },
  })
}

export function useSessionAudioUrl(id: string | undefined, enabled: boolean) {
  return useQuery<ScribeAudioUrl | null>({
    queryKey: ['scribe', 'audio-url', id],
    enabled: Boolean(id) && enabled,
    meta: { silentError: true },
    queryFn: async () => {
      const { data, response } = await api.GET('/scribe/sessions/{id}/audio-url', {
        params: { path: { id: id! } },
      })
      if (response.status === 404) return null
      if (!response.ok) {
        const attached = (response as unknown as { __apiError?: unknown }).__apiError
        throw attached ?? new Error(`Audio URL request failed: ${response.status}`)
      }
      return data ?? null
    },
  })
}

/** A finished session's transcript, all pages (capped), for the recap's "Ask about this lesson". */
export function useSessionTranscript(id: string | undefined, enabled: boolean) {
  return useQuery<ScribeTranscriptChunk[]>({
    queryKey: ['scribe', 'transcript', id],
    enabled: Boolean(id) && enabled,
    staleTime: 60_000,
    meta: { silentError: true },
    queryFn: async () => {
      const items: ScribeTranscriptChunk[] = []
      let cursor: string | null = null
      for (let page = 0; page < 20; page += 1) {
        const query: Record<string, unknown> = cursor ? { cursor } : {}
        const result: ScribeTranscriptPage = await call(
          api.GET('/scribe/sessions/{id}/transcript', { params: { path: { id: id! }, query } }),
        )
        items.push(...result.items)
        if (!result.nextCursor) break
        cursor = result.nextCursor
      }
      return items
    },
  })
}