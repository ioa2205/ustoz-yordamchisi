/**
 * Phase 16 — intervention board drag/drop. Dropping a card into a column issues
 * the right mutation: lifecycle endpoints (/start, /complete, /dismiss) where
 * they map, else a generic PATCH. Cache updates optimistically.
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

function capturingFetch(status: string) {
  const calls: Array<{ url: string; method: string }> = []
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = input instanceof Request ? input : new Request(String(input), init)
    calls.push({ url: req.url, method: req.method })
    return new Response(JSON.stringify({ id: 'i1', status }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }) as never
  return calls
}

describe('useMoveIntervention', () => {
  it('routes a move to IN_PROGRESS through /start and patches the cache optimistically', async () => {
    const calls = capturingFetch('IN_PROGRESS')
    const { useMoveIntervention } = await import('@/features/interventions/hooks')
    const { qk } = await import('@/lib/query/keys')
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
    const key = qk.classrooms.interventions('class-1')
    client.setQueryData(key, [{ id: 'i1', status: 'SUGGESTED', title: 'Tutoring' }])

    const { result } = renderHook(() => useMoveIntervention('class-1'), { wrapper: wrapper(client) })
    result.current.mutate({ id: 'i1', status: 'IN_PROGRESS' })

    // Optimistic cache flip happens synchronously in onMutate.
    await waitFor(() => {
      const cards = client.getQueryData(key) as Array<{ id: string; status: string }>
      expect(cards[0]?.status).toBe('IN_PROGRESS')
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(calls.some((c) => /\/interventions\/i1\/start$/.test(c.url) && c.method === 'POST')).toBe(true)
  })

  it('uses a PATCH for a non-lifecycle status (PLANNED)', async () => {
    const calls = capturingFetch('PLANNED')
    const { useMoveIntervention } = await import('@/features/interventions/hooks')
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
    const { result } = renderHook(() => useMoveIntervention('class-1'), { wrapper: wrapper(client) })

    result.current.mutate({ id: 'i1', status: 'PLANNED' })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(calls.some((c) => /\/interventions\/i1$/.test(c.url) && c.method === 'PATCH')).toBe(true)
  })
})
