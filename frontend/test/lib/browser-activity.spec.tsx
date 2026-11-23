import { act, cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  io: vi.fn(),
  post: vi.fn(),
}))
vi.mock('next-auth/react', () => ({
  getSession: mocks.getSession,
  useSession: () => ({ status: 'authenticated', data: { accessToken: 'saved-session' } }),
}))
vi.mock('@/lib/env', () => ({ env: { apiBaseUrl: () => 'http://api.test/api/v1' } }))
vi.mock('socket.io-client', () => ({ io: mocks.io }))
vi.mock('@/lib/api/client', () => ({
  api: { POST: mocks.post },
  call: async (promise: Promise<unknown>) => promise,
}))

import { BrowserActivityProvider } from '@/lib/runtime/BrowserActivityProvider'
import { useNamespaceSocket } from '@/lib/realtime/useNamespaceSocket'

function SocketConsumer({ recording = false }: { recording?: boolean }) {
  useNamespaceSocket({ namespace: recording ? 'scribe' : 'jobs', keepAliveWhenHidden: recording })
  return null
}

let hidden = false
let idleEnabled = true

beforeEach(() => {
  hidden = false
  idleEnabled = true
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() =>
    hidden ? 'hidden' : 'visible',
  )
  mocks.getSession.mockResolvedValue({ accessToken: 'saved-session' })
  mocks.post.mockResolvedValue({ token: 'fresh-socket-token' })
  mocks.io.mockImplementation(() => ({ on: vi.fn(), disconnect: vi.fn() }))
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async (url: string) =>
        new Response(
          url.endsWith('/config') ? JSON.stringify({ idleModeEnabled: idleEnabled }) : null,
          { status: url.endsWith('/config') ? 200 : 204 },
        ),
    ),
  )
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

function visibility(value: boolean) {
  act(() => {
    hidden = value
    document.dispatchEvent(new Event('visibilitychange'))
  })
}

describe('browser idle activity', () => {
  it('disconnects hidden tabs and wakes with an already signed-in session when they return', async () => {
    render(
      <BrowserActivityProvider>
        <SocketConsumer />
      </BrowserActivityProvider>,
    )
    await waitFor(() => expect(mocks.getSession).toHaveBeenCalled())
    await waitFor(() => expect(mocks.io).toHaveBeenCalledOnce())
    const first = mocks.io.mock.results[0]!.value
    visibility(true)
    await waitFor(() => expect(first.disconnect).toHaveBeenCalledOnce())
    const count = mocks.getSession.mock.calls.length
    visibility(false)
    await waitFor(() => expect(mocks.getSession.mock.calls.length).toBeGreaterThan(count))
    await waitFor(() => expect(mocks.io).toHaveBeenCalledTimes(2))
    expect(mocks.post).toHaveBeenCalledTimes(2)
  })

  it('keeps a live ClassScribe recording connected while hidden', async () => {
    render(
      <BrowserActivityProvider>
        <SocketConsumer recording />
      </BrowserActivityProvider>,
    )
    await waitFor(() => expect(mocks.getSession).toHaveBeenCalled())
    await waitFor(() => expect(mocks.io).toHaveBeenCalledOnce())
    visibility(true)
    expect(mocks.io.mock.results[0]!.value.disconnect).not.toHaveBeenCalled()
  })

  it('restores ordinary continuous socket behavior with the single backend setting off', async () => {
    idleEnabled = false
    render(
      <BrowserActivityProvider>
        <SocketConsumer />
      </BrowserActivityProvider>,
    )
    await waitFor(() => expect(mocks.io).toHaveBeenCalledOnce())
    visibility(true)
    expect(mocks.io.mock.results[0]!.value.disconnect).not.toHaveBeenCalled()
    expect(mocks.getSession).not.toHaveBeenCalled()
  })
})
