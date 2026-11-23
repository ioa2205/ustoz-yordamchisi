import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'

// Mock next-auth/react before importing client so its middleware picks up
// the mock. The credential payload is deliberately minimal — we only care
// about whether the auth header gets attached, not which session shape.
const getSessionMock = vi.fn()
const signInMock = vi.fn()
const signOutMock = vi.fn()
vi.mock('next-auth/react', () => ({
  getSession: getSessionMock,
  signIn: signInMock,
  signOut: signOutMock,
}))

vi.mock('@/lib/env', () => ({
  env: {
    apiBaseUrl: () => 'http://api.test/api/v1',
    serverApiBaseUrl: () => 'http://api.test/api/v1',
  },
}))

let originalFetch: typeof fetch

beforeEach(() => {
  getSessionMock.mockReset()
  signInMock.mockReset()
  signOutMock.mockReset()
  originalFetch = globalThis.fetch
})

afterEach(() => {
  globalThis.fetch = originalFetch
  vi.resetModules()
})

describe('api client', () => {
  it('attaches Authorization: Bearer from the active session', async () => {
    getSessionMock.mockResolvedValue({ accessToken: 'tok-1', user: { id: 'u1' } })
    const fetchSpy = vi.fn(async (input: Request | string) => {
      const req = typeof input === 'string' ? new Request(input) : input
      expect(req.headers.get('authorization')).toBe('Bearer tok-1')
      return new Response(JSON.stringify({ user: {} }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    })
    globalThis.fetch = fetchSpy as never

    const { api } = await import('@/lib/api/client')
    const { data, error } = await api.GET('/users/me', {})
    expect(error).toBeUndefined()
    expect(data).toBeDefined()
    expect(fetchSpy).toHaveBeenCalledOnce()
  })

  it('refreshes once on 401 and retries with the new token', async () => {
    getSessionMock
      .mockResolvedValueOnce({ accessToken: 'tok-old', user: { id: 'u1' } }) // initial attach
      .mockResolvedValueOnce({ accessToken: 'tok-new', user: { id: 'u1' } }) // refresh check
      .mockResolvedValueOnce({ accessToken: 'tok-new', user: { id: 'u1' } }) // retry attach

    let calls = 0
    const fetchSpy = vi.fn(async (input: Request | string) => {
      calls += 1
      const req = typeof input === 'string' ? new Request(input) : input
      if (calls === 1) {
        return new Response(JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'no' } }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        })
      }
      expect(req.headers.get('authorization')).toBe('Bearer tok-new')
      expect(req.headers.get('x-skip-refresh')).toBe('1')
      return new Response(JSON.stringify({ user: {} }), { status: 200 })
    })
    globalThis.fetch = fetchSpy as never

    const { api } = await import('@/lib/api/client')
    const result = await api.GET('/users/me', {})
    expect(result.response.status).toBe(200)
    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })

  it('normalizes non-2xx into an ApiError envelope with requestId', async () => {
    getSessionMock.mockResolvedValue({ accessToken: 't', user: { id: 'u' } })
    globalThis.fetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'bad input',
            requestId: 'req-42',
          },
        }),
        { status: 400, headers: { 'x-request-id': 'req-42' } },
      ),
    ) as never

    const { api, call } = await import('@/lib/api/client')
    const { ApiError } = await import('@/lib/api/error')
    await expect(call(api.GET('/users/me', {}))).rejects.toBeInstanceOf(ApiError)
    try {
      await call(api.GET('/users/me', {}))
    } catch (err) {
      const e = err as InstanceType<typeof ApiError>
      expect(e.code).toBe('VALIDATION_ERROR')
      expect(e.requestId).toBe('req-42')
    }
  })

  it('preserves saved sessions when refresh is temporarily unavailable', async () => {
    getSessionMock
      .mockResolvedValueOnce({ accessToken: 'old-token' })
      .mockResolvedValueOnce({ accessToken: 'old-token', error: 'RefreshUnavailable' })
    globalThis.fetch = vi.fn(async () => new Response('{}', { status: 401 })) as never
    const { api } = await import('@/lib/api/client')
    const response = await api.GET('/users/me', {})
    expect(response.response.status).toBe(503)
    expect(signOutMock).not.toHaveBeenCalled()
    expect(signInMock).not.toHaveBeenCalled()
  })
})
