'use client'

import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
// The same `toast` every feature imports from @app/ui: the app has one
// <Toaster>, and it only hears toasts from its own copy of sonner.
import { toast } from '@app/ui'
import type { ApiError } from '../api/error'
import { describeError } from './error-copy'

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
  const { title, description } = describeError(error)
  toast.error(title, { description })
}

declare module '@tanstack/react-query' {
  interface Register {
    queryMeta: { silentError?: boolean }
    mutationMeta: { silentError?: boolean }
    // Default error type so `humanizeError` narrows correctly in callers.
    defaultError: ApiError
  }
}
