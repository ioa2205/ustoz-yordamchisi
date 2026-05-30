'use client'

import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ApiError, isApiError } from '../api/error'

/**
 * Default QueryClient used app-wide. Defaults follow architecture §9:
 *   - `staleTime: 30s` — UI feels live without thrashing the server.
 *   - `retry: 1`        — one auto-retry for transient blips.
 *   - `refetchOnWindowFocus: false` — opt back in per query when it matters
 *                                     (live class roster, scribe transcript).
 *
 * Cache-level `onError` fires for *all* queries and mutations; individual
 * hooks can override by passing their own `onError` to suppress the toast.
 */
export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        if (query.meta?.silentError) return
        reportToast(error)
      },
    }),
    mutationCache: new MutationCache({
      onError: (error, _vars, _ctx, mutation) => {
        if (mutation.meta?.silentError) return
        reportToast(error)
      },
    }),
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        staleTime: 30_000,
        retry: 1,
      },
      mutations: {
        retry: 0,
      },
    },
  })
}

function reportToast(error: unknown): void {
  if (typeof window === 'undefined') return
  if (isApiError(error)) {
    const description = error.requestId
      ? `${error.message}\nReference: ${error.requestId}`
      : error.message
    toast.error(error.code, { description })
    return
  }
  if (error instanceof Error) {
    toast.error('Error', { description: error.message })
    return
  }
  toast.error('Error', { description: 'Something went wrong' })
}

declare module '@tanstack/react-query' {
  interface Register {
    queryMeta: { silentError?: boolean }
    mutationMeta: { silentError?: boolean }
    // Default error type so `humanizeError` narrows correctly in callers.
    defaultError: ApiError
  }
}
