import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement, type ReactNode } from 'react'
import type { JobStatus } from '@app/types'

// ── Hoisted mock socket ──────────────────────────────────────────────────────
// A self-contained fake `socket.io-client` Socket (mirrors test/mocks/socket.ts
// but defined inline so it is available inside the hoisted vi.mock factory — a
// relative `require` inside vi.hoisted does not resolve under vite). `io()`
// returns whatever socket `sock.socket` currently points at; `beforeEach` swaps
// in a fresh one so handlers / emitted events never leak across tests.
type Handler = (...args: unknown[]) => void

class FakeSocket {
  connected = false
  readonly emitted: { event: string; args: unknown[] }[] = []
  private readonly handlers = new Map<string, Set<Handler>>()

  on = vi.fn((event: string, cb: Handler): this => {
    if (!this.handlers.has(event)) this.handlers.set(event, new Set())
    this.handlers.get(event)!.add(cb)
    return this
  })

  off = vi.fn((event: string, cb?: Handler): this => {
    if (!cb) this.handlers.delete(event)
    else this.handlers.get(event)?.delete(cb)
    return this
  })

  emit = vi.fn((event: string, ...args: unknown[]): this => {
    this.emitted.push({ event, args })
    return this
  })

  connect = vi.fn((): this => {
    this.connected = true
    this.serverEmit('connect')
    return this
  })

  disconnect = vi.fn((): this => {
    this.connected = false
    this.serverEmit('disconnect', 'io client disconnect')
    return this
  })

  /** Test-only: fire `event` to everything registered via `on`. */
  serverEmit(event: string, ...args: unknown[]): void {
    for (const cb of this.handlers.get(event) ?? []) cb(...args)
  }
}

const sock = vi.hoisted(() => ({ socket: null as unknown as FakeSocket }))

vi.mock('socket.io-client', () => {
  const io = vi.fn(() => sock.socket)
  return { io, default: io }
})

vi.mock('next-auth/react', () => ({
  useSession: () => ({ data: { accessToken: 'access-token' }, status: 'authenticated' }),
}))

vi.mock('@/lib/env', () => ({
  env: {
    apiBaseUrl: () => 'http://api.test/api/v1',
    serverApiBaseUrl: () => 'http://api.test/api/v1',
  },
}))

vi.mock('@/lib/api/client', () => ({
  api: { GET: vi.fn(), POST: vi.fn(), PATCH: vi.fn(), PUT: vi.fn(), DELETE: vi.fn() },
  call: vi.fn(),
}))

// Imported AFTER the mocks so they resolve the mocked modules.
import { io } from 'socket.io-client'
import { api, call } from '@/lib/api/client'
import { useJob } from '@/lib/jobs/useJob'
import { JobsSocketProvider } from '@/lib/jobs/JobsSocketProvider'
import {
  useNotifications,
  useUnreadNotificationsCount,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
} from '@/lib/notifications/use-notifications'

function makeClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
}

function plainWrapper(client: QueryClient) {
  return ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children)
}

beforeEach(() => {
  // Fresh socket each test so handlers / emitted events never leak.
  sock.socket = new FakeSocket()
  ;(io as unknown as ReturnType<typeof vi.fn>).mockClear()
  ;(api.GET as ReturnType<typeof vi.fn>).mockReset()
  ;(api.POST as ReturnType<typeof vi.fn>).mockReset()
  ;(api.PATCH as ReturnType<typeof vi.fn>).mockReset()
  ;(call as unknown as ReturnType<typeof vi.fn>).mockReset()
})

afterEach(() => {
  vi.useRealTimers()
})

// ─────────────────────────────────────────────────────────────────────────────
// useJob — SOCKET path
// ─────────────────────────────────────────────────────────────────────────────
describe('useJob (socket path)', () => {
  it('updates from a job:update socket event and does NOT poll once connected', async () => {
    // The provider mints a socket token (POST /auth/socket-token) then calls io().
    ;(api.POST as ReturnType<typeof vi.fn>).mockImplementation(() => Promise.resolve({}))

    const socketJob: JobStatus = {
      id: 'job-socket',
      // Non-terminal status: this is the case where the polling path WOULD poll
      // every 2 s, but the socket path must keep refetchInterval === false.
      status: 'active',
      progress: 42,
      result: { via: 'socket' },
    }

    // `call` is used both for /auth/socket-token (provider) and for the initial
    // /jobs/{id} fetch (useJob queryFn). Return a token-ish object for the POST
    // and a distinct "stale" job for the GET so we can prove the socket value
    // wins and that no extra GETs fire.
    let getCalls = 0
    ;(call as unknown as ReturnType<typeof vi.fn>).mockImplementation(async () => {
      // The provider awaits call(api.POST(...)) -> needs a `.token`.
      // The hook awaits call(api.GET(...)) -> returns a JobStatus.
      // Distinguish by inspecting which api fn was most recently invoked.
      const lastGet = (api.GET as ReturnType<typeof vi.fn>).mock.calls.length
      const lastPost = (api.POST as ReturnType<typeof vi.fn>).mock.calls.length
      if (lastGet > getCalls && lastGet >= lastPost) {
        getCalls = lastGet
        const stale: JobStatus = { id: 'job-socket', status: 'queued', progress: 0 }
        return stale
      }
      return { token: 'socket-token', expiresIn: 60 }
    })
    ;(api.GET as ReturnType<typeof vi.fn>).mockImplementation(() => Promise.resolve({}))

    const client = makeClient()
    const provider = ({ children }: { children: ReactNode }) =>
      createElement(
        QueryClientProvider,
        { client },
        createElement(JobsSocketProvider, null, children as ReactNode),
      )

    const { result } = renderHook(() => useJob('job-socket'), { wrapper: provider })

    // Provider's async connect resolves and calls io().
    await waitFor(() => expect(io).toHaveBeenCalled())

    // Drive the socket: connect, then push a job:update for our job id.
    act(() => {
      sock.socket.serverEmit('connect')
      sock.socket.serverEmit('job:update', socketJob)
    })

    // The hook reflects the SOCKET-provided payload (distinct `result.via`).
    await waitFor(() => expect(result.current?.progress).toBe(42))
    expect(result.current?.status).toBe('active')
    expect((result.current?.result as { via?: string })?.via).toBe('socket')

    // Now prove it does NOT poll: the GET endpoint was hit at most once (the
    // initial mount fetch) and never again on a 2 s interval. Advance well past
    // several poll windows.
    const getCallsAfterConnect = (api.GET as ReturnType<typeof vi.fn>).mock.calls.length
    await act(async () => {
      await new Promise((r) => setTimeout(r, 150))
    })
    expect((api.GET as ReturnType<typeof vi.fn>).mock.calls.length).toBe(getCallsAfterConnect)
    // The connected socket must have suppressed any 2 s polling refetch.
    expect((api.GET as ReturnType<typeof vi.fn>).mock.calls.length).toBeLessThanOrEqual(1)
  })

  it('returns null and does not connect/fetch when jobId is undefined (provider still mounts)', async () => {
    ;(api.POST as ReturnType<typeof vi.fn>).mockImplementation(() => Promise.resolve({}))
    ;(call as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({ token: 't', expiresIn: 60 })
    ;(api.GET as ReturnType<typeof vi.fn>).mockImplementation(() => Promise.resolve({}))

    const client = makeClient()
    const provider = ({ children }: { children: ReactNode }) =>
      createElement(
        QueryClientProvider,
        { client },
        createElement(JobsSocketProvider, null, children as ReactNode),
      )

    const { result } = renderHook(() => useJob(undefined), { wrapper: provider })
    expect(result.current).toBeNull()

    // Give the provider's async connect + a react-query tick a moment.
    await waitFor(() => expect(io).toHaveBeenCalled())
    // queryFn is disabled (enabled === false), so /jobs/{id} is never fetched.
    expect(api.GET).not.toHaveBeenCalled()
    expect(result.current).toBeNull()
  })

  it('falls back to polling when no JobsSocketProvider is mounted (connected:false)', async () => {
    const polled: JobStatus = { id: 'job-poll', status: 'completed', progress: 100, result: { ok: true } }
    ;(call as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(polled)
    ;(api.GET as ReturnType<typeof vi.fn>).mockImplementation(() => Promise.resolve({}))

    const client = makeClient()
    const { result } = renderHook(() => useJob('job-poll'), { wrapper: plainWrapper(client) })

    await waitFor(() => expect(result.current?.status).toBe('completed'))
    expect((result.current?.result as { ok?: boolean })?.ok).toBe(true)
    // The default context is { connected:false }, so the polling queryFn ran.
    expect(api.GET).toHaveBeenCalledWith('/jobs/{id}', { params: { path: { id: 'job-poll' } } })
  })

  it('handles JobsGateway progress, completed, and failed events on /jobs', async () => {
    ;(api.POST as ReturnType<typeof vi.fn>).mockImplementation(() => Promise.resolve({}))
    let getCalls = 0
    ;(call as unknown as ReturnType<typeof vi.fn>).mockImplementation(async () => {
      const lastGet = (api.GET as ReturnType<typeof vi.fn>).mock.calls.length
      const lastPost = (api.POST as ReturnType<typeof vi.fn>).mock.calls.length
      if (lastGet > getCalls && lastGet >= lastPost) {
        getCalls = lastGet
        return { id: 'job-gw', status: 'queued', progress: 0 } satisfies JobStatus
      }
      return { token: 'socket-token', expiresIn: 60 }
    })
    ;(api.GET as ReturnType<typeof vi.fn>).mockImplementation(() => Promise.resolve({}))

    const client = makeClient()
    const provider = ({ children }: { children: ReactNode }) =>
      createElement(
        QueryClientProvider,
        { client },
        createElement(JobsSocketProvider, null, children as ReactNode),
      )

    const { result: job1 } = renderHook(() => useJob('job-gw'), { wrapper: provider })
    await waitFor(() => expect(io).toHaveBeenCalled())

    act(() => {
      sock.socket.serverEmit('connect')
      sock.socket.serverEmit('progress', { queue: 'ai-generation', jobId: 'job-gw', progress: 55 })
    })

    await waitFor(() => expect(job1.current?.progress).toBe(55))
    expect(job1.current?.status).toBe('active')

    const callsAfterProgress = (api.GET as ReturnType<typeof vi.fn>).mock.calls.length
    await act(async () => {
      await new Promise((r) => setTimeout(r, 80))
    })
    expect((api.GET as ReturnType<typeof vi.fn>).mock.calls.length).toBe(callsAfterProgress)

    act(() => {
      sock.socket.serverEmit('completed', {
        queue: 'ai-generation',
        jobId: 'job-gw',
        result: JSON.stringify({ entityId: 'asg-1' }),
      })
    })

    await waitFor(() => expect(job1.current?.status).toBe('completed'))
    expect(job1.current?.progress).toBe(100)
    expect(job1.current?.result).toEqual({ entityId: 'asg-1' })

    const { result: job2 } = renderHook(() => useJob('job-gw-fail'), { wrapper: provider })
    act(() => {
      sock.socket.serverEmit('failed', {
        queue: 'ai-generation',
        jobId: 'job-gw-fail',
        error: 'Upstream timeout',
      })
    })

    await waitFor(() => expect(job2.current?.status).toBe('failed'))
    expect(job2.current?.error).toEqual({ code: 'JOB_FAILED', message: 'Upstream timeout' })
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// use-notifications
// ─────────────────────────────────────────────────────────────────────────────
describe('use-notifications', () => {
  it('useNotifications fetches the list and forwards unreadOnly + limit query params', async () => {
    const listResponse = {
      items: [
        { id: 'n1', type: 'system', title: 'Hi', body: null, payload: {}, readAt: null, createdAt: '2026-05-30T00:00:00Z' },
      ],
      nextCursor: null,
      unreadCount: 3,
    }
    ;(call as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(listResponse)
    ;(api.GET as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve({}))

    const client = makeClient()
    const { result } = renderHook(() => useNotifications({ unreadOnly: true, limit: 10 }), {
      wrapper: plainWrapper(client),
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(listResponse)
    expect(result.current.data?.unreadCount).toBe(3)
    expect(api.GET).toHaveBeenCalledWith('/notifications', {
      params: { query: { unreadOnly: true, limit: 10 } },
    })
  })

  it('useNotifications omits query params when none are provided', async () => {
    ;(call as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      items: [],
      nextCursor: null,
      unreadCount: 0,
    })
    ;(api.GET as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve({}))

    const client = makeClient()
    const { result } = renderHook(() => useNotifications(), { wrapper: plainWrapper(client) })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(api.GET).toHaveBeenCalledWith('/notifications', { params: { query: {} } })
  })

  it('useUnreadNotificationsCount fetches the unread count', async () => {
    ;(call as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({ count: 7 })
    ;(api.GET as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve({}))

    const client = makeClient()
    const { result } = renderHook(() => useUnreadNotificationsCount(), {
      wrapper: plainWrapper(client),
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual({ count: 7 })
    expect(api.GET).toHaveBeenCalledWith('/notifications/unread-count')
  })

  it('useMarkNotificationRead PATCHes /notifications/{id}/read and invalidates caches', async () => {
    const marked = {
      id: 'n1',
      type: 'system',
      title: 'Hi',
      body: null,
      payload: {},
      readAt: '2026-05-30T01:00:00Z',
      createdAt: '2026-05-30T00:00:00Z',
    }
    ;(call as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(marked)
    ;(api.PATCH as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve({}))

    const client = makeClient()
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries')

    const { result } = renderHook(() => useMarkNotificationRead(), {
      wrapper: plainWrapper(client),
    })

    const out = await result.current.mutateAsync({ id: 'n1' })
    expect(out).toEqual(marked)
    expect(call).toHaveBeenCalled()
    expect(api.PATCH).toHaveBeenCalledWith('/notifications/{id}/read', {
      params: { path: { id: 'n1' } },
    })
    // onSuccess invalidates the whole family — every list (whatever its
    // params) and the unread count.
    await waitFor(() => expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['notifications'] }))
  })

  it('a read refreshes the panel’s list, which is fetched with params', async () => {
    ;(call as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({})
    ;(api.PATCH as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve({}))

    const client = makeClient()
    client.setQueryData(['notifications', 'list', { limit: 30 }], { items: [], nextCursor: null, unreadCount: 1 })
    client.setQueryData(['notifications', 'unread-count'], { count: 1 })

    const { result } = renderHook(() => useMarkNotificationRead(), { wrapper: plainWrapper(client) })
    await result.current.mutateAsync({ id: 'n1' })

    await waitFor(() => {
      expect(client.getQueryState(['notifications', 'list', { limit: 30 }])?.isInvalidated).toBe(true)
      expect(client.getQueryState(['notifications', 'unread-count'])?.isInvalidated).toBe(true)
    })
  })

  it('useMarkAllNotificationsRead POSTs /notifications/read-all and invalidates caches', async () => {
    ;(call as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({ updated: 5 })
    ;(api.POST as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve({}))

    const client = makeClient()
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries')

    const { result } = renderHook(() => useMarkAllNotificationsRead(), {
      wrapper: plainWrapper(client),
    })

    const out = await result.current.mutateAsync()
    expect(out).toEqual({ updated: 5 })
    expect(api.POST).toHaveBeenCalledWith('/notifications/read-all')
    await waitFor(() => expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['notifications'] }))
  })
})
