/**
 * Unit tests for the NextAuth access-token refresh helper.
 *
 * The load-bearing property is the concurrent-rotation dedupe: the backend
 * burns the whole session family if an already-rotated refresh token is
 * presented again, and the jwt callback can run concurrently — so two
 * simultaneous refreshes of the same token MUST collapse to one HTTP rotation.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/env', () => ({
  env: { serverApiBaseUrl: () => 'http://backend.test/api/v1' },
}))

import { needsRefresh, refreshAccessToken } from '@/lib/auth-refresh'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('needsRefresh', () => {
  const now = 1_000_000_000_000

  it('is false when there is no expiry', () => {
    expect(needsRefresh(undefined, now)).toBe(false)
  })

  it('is false well before expiry (outside the 60s skew)', () => {
    expect(needsRefresh(now + 5 * 60_000, now)).toBe(false)
  })

  it('is true within the 60s skew window', () => {
    expect(needsRefresh(now + 30_000, now)).toBe(true)
  })

  it('is true once past expiry', () => {
    expect(needsRefresh(now - 1, now)).toBe(true)
  })
})

describe('refreshAccessToken', () => {
  it('POSTs to the mobile refresh endpoint with the x-client header and returns rotated tokens', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ accessToken: 'a2', refreshToken: 'r2', expiresIn: 900 }),
    }))
    vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch)

    const result = await refreshAccessToken('r1')

    expect(result).toEqual({ accessToken: 'a2', refreshToken: 'r2', expiresIn: 900 })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('http://backend.test/api/v1/auth/mobile/refresh')
    expect((init.headers as Record<string, string>)['x-client']).toBe('mobile')
    expect(init.body).toBe(JSON.stringify({ refreshToken: 'r1' }))
  })

  it('throws on a non-2xx response (caller degrades to re-login)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 401, json: async () => ({}) })) as unknown as typeof fetch,
    )
    await expect(refreshAccessToken('r1')).rejects.toThrow(/refresh_failed_401/)
  })

  it('dedupes concurrent rotations of the same token to a single HTTP call', async () => {
    let resolveFetch: (v: unknown) => void = () => {}
    const gate = new Promise((r) => {
      resolveFetch = r
    })
    const fetchMock = vi.fn(async () => {
      await gate
      return { ok: true, json: async () => ({ accessToken: 'a2', refreshToken: 'r2', expiresIn: 900 }) }
    })
    vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch)

    // Fire both before the first resolves — they must share one rotation.
    const p1 = refreshAccessToken('same-token')
    const p2 = refreshAccessToken('same-token')
    resolveFetch(null)
    const [r1, r2] = await Promise.all([p1, p2])

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(r1).toEqual(r2)
    expect(r1.refreshToken).toBe('r2')
  })
})
