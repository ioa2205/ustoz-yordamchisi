import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement, type ReactNode } from 'react'

// useJob reads JobsSocketProvider context; the default (no provider mounted
// in this test) returns `{ socket: null, connected: false }`, so the hook
// falls into the polling path. That's exactly the path we want to verify.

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

describe('useJob', () => {
  it('returns the job payload from the polling endpoint', async () => {
    globalThis.fetch = vi.fn(async () =>
      new Response(
        JSON.stringify({ id: 'job-1', status: 'completed', progress: 100, result: { ok: true } }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    ) as never

    const { useJob } = await import('@/lib/jobs/useJob')
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { result } = renderHook(() => useJob('job-1'), { wrapper: wrapper(client) })

    await waitFor(() => expect(result.current?.status).toBe('completed'))
    expect(result.current?.result).toEqual({ ok: true })
  })

  it('is disabled when jobId is undefined', async () => {
    const fetchSpy = vi.fn()
    globalThis.fetch = fetchSpy as never

    const { useJob } = await import('@/lib/jobs/useJob')
    const client = new QueryClient()
    const { result } = renderHook(() => useJob(undefined), { wrapper: wrapper(client) })
    expect(result.current).toBeNull()
    // Give react-query a tick — it should NOT have fetched.
    await new Promise((r) => setTimeout(r, 10))
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})
