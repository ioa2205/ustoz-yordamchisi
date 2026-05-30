/**
 * Phase 15 — library list hook param plumbing. Verifies that filter
 * combinations get serialized into the GET /library query string the
 * backend expects, and that favorite-toggle mutations update the cache
 * optimistically.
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

describe('useLibrary — filter wiring', () => {
  it('serializes type + favoritesOnly + tags into the GET /library query', async () => {
    let capturedUrl: string | null = null
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      capturedUrl = input instanceof Request ? input.url : String(input)
      return new Response(
        JSON.stringify({ items: [], pageInfo: { nextCursor: null, hasMore: false } }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )
    }) as never

    const { useLibrary } = await import('@/features/library/hooks')
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { result } = renderHook(
      () =>
        useLibrary({
          type: 'LESSON_PLAN',
          favoritesOnly: true,
          tags: ['algebra', 'unit-1'],
          subject: 'Math',
        }),
      { wrapper: wrapper(client) },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(capturedUrl).toMatch(/type=LESSON_PLAN/)
    expect(capturedUrl).toMatch(/favoritesOnly=true/)
    expect(capturedUrl).toMatch(/tags=algebra%2Cunit-1/)
    expect(capturedUrl).toMatch(/subject=Math/)
  })
})

describe('useFavoriteToggle — optimistic flip', () => {
  it('flips isFavorite in the library cache immediately', async () => {
    globalThis.fetch = vi.fn(async () =>
      new Response(JSON.stringify({ favoriteId: 'fav-1' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    ) as never

    const { useFavoriteToggle } = await import('@/features/library/hooks')
    const { qk } = await import('@/lib/query/keys')
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    const seedKey = qk.library.list({})
    client.setQueryData(seedKey, {
      pages: [
        {
          items: [
            { id: 'item-a', type: 'LESSON_PLAN', isFavorite: false },
            { id: 'item-b', type: 'RESOURCE', isFavorite: true },
          ],
          pageInfo: { nextCursor: null, hasMore: false },
        },
      ],
      pageParams: [null],
    })

    const { result } = renderHook(() => useFavoriteToggle(), { wrapper: wrapper(client) })

    result.current.mutate({ type: 'LESSON_PLAN', itemId: 'item-a', current: false })

    await waitFor(() => {
      const cached = client.getQueryData(seedKey) as {
        pages: Array<{ items: Array<{ id: string; isFavorite: boolean }> }>
      } | undefined
      const a = cached?.pages[0]?.items.find((i) => i.id === 'item-a')
      expect(a?.isFavorite).toBe(true)
    })
  })
})
