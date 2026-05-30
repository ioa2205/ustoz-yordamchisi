/**
 * Phase 15 — refine + update hooks. These verify the optimistic-cache flow
 * and the job follow-up wiring that LessonRefinePanel relies on.
 *
 * The full E2E (Playwright) lives in refine.e2e.ts; this is the unit-test
 * complement that catches regressions in hook logic without booting servers.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement, type ReactNode } from 'react'

vi.mock('next-auth/react', () => ({
  getSession: vi.fn().mockResolvedValue({ accessToken: 't' }),
  signIn: vi.fn(),
  signOut: vi.fn(),
}))

vi.mock('@/lib/env', () => ({
  env: {
    apiBaseUrl: () => 'http://api.test/api/v1',
    serverApiBaseUrl: () => 'http://api.test/api/v1',
  },
}))

let originalFetch: typeof fetch

beforeEach(() => {
  originalFetch = globalThis.fetch
})

afterEach(() => {
  globalThis.fetch = originalFetch
  vi.resetModules()
})

function wrapper(client: QueryClient) {
  return ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children)
}

describe('useRefineLesson', () => {
  it('captures the jobId returned by /lessons/{id}/refine and follows the job', async () => {
    let calls = 0
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = input instanceof Request ? input.url : String(input)
      calls += 1
      if (url.endsWith('/lessons/lesson-1/refine')) {
        return new Response(JSON.stringify({ jobId: 'job-42' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      if (url.includes('/jobs/job-42')) {
        return new Response(
          JSON.stringify({
            id: 'job-42',
            status: 'completed',
            progress: 100,
            result: { title: 'Refined title', objectives: ['New objective'] },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )
      }
      return new Response('{}', { status: 200 })
    }) as never

    const { useRefineLesson } = await import('@/features/lessons/hooks')
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { result } = renderHook(() => useRefineLesson('lesson-1'), {
      wrapper: wrapper(client),
    })

    result.current.refine({ instruction: 'Add a warm-up activity' })

    await waitFor(() => expect(result.current.jobId).toBe('job-42'))
    await waitFor(() => expect(result.current.job?.status).toBe('completed'))
    expect((result.current.job?.result as { title?: string })?.title).toBe('Refined title')
    expect(calls).toBeGreaterThanOrEqual(2)
  })
})

describe('useUpdateLesson — optimistic cache', () => {
  it('mutates the detail cache before the network call resolves', async () => {
    let resolveFetch: (() => void) | null = null
    globalThis.fetch = vi.fn(async () => {
      await new Promise<void>((res) => {
        resolveFetch = res
      })
      return new Response(JSON.stringify({ id: 'lesson-1', title: 'Server-side wins' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }) as never

    const { useUpdateLesson } = await import('@/features/lessons/hooks')
    const { qk } = await import('@/lib/query/keys')
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    client.setQueryData(qk.lessons.detail('lesson-1'), {
      id: 'lesson-1',
      title: 'Old title',
      objectives: [],
    })

    const { result } = renderHook(() => useUpdateLesson(), { wrapper: wrapper(client) })

    result.current.mutate({ id: 'lesson-1', body: { title: 'New title' } })

    // The optimistic onMutate runs synchronously after the mutation starts.
    await waitFor(() => {
      const cached = client.getQueryData(qk.lessons.detail('lesson-1')) as {
        title: string
      } | undefined
      expect(cached?.title).toBe('New title')
    })

    // Let the network finish so the test cleanly tears down.
    resolveFetch?.()
  })
})
