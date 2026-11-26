import { describe, expect, it, vi, beforeAll, afterEach } from 'vitest'
import { render, fireEvent, waitFor, screen, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NextIntlClientProvider } from 'next-intl'
import type { ReactNode } from 'react'
import appMessages from '../../messages/en/app.json'
import scribeMessages from '../../messages/en/scribe.json'

// ── Mocks (hoisted above imports) ────────────────────────────────────────────
vi.mock('next/navigation', () => ({
  usePathname: () => '/app',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))

vi.mock('next-auth/react', () => ({
  useSession: () => ({ data: { accessToken: 'access-token' }, status: 'authenticated' }),
}))

vi.mock('socket.io-client', () => {
  const handlers: Record<string, ((...args: unknown[]) => void)[]> = {}
  const socket = {
    connected: true,
    on: (event: string, cb: (...args: unknown[]) => void) => {
      ;(handlers[event] ||= []).push(cb)
    },
    emit: (event: string, _payload: unknown, ack?: (res: unknown) => void) => {
      if (event === 'joinSession') ack?.({ ok: true, room: 'scribe:session:sess-1' })
      if (event === 'audioChunk') ack?.({ ok: true })
    },
    disconnect: () => undefined,
  }
  ;(globalThis as Record<string, unknown>).__fireSocket = (event: string, ...args: unknown[]) => {
    ;(handlers[event] || []).forEach((cb) => cb(...args))
  }
  return { io: vi.fn(() => socket) }
})

vi.mock('@/lib/api/client', () => {
  const responses: Record<string, unknown> = {
    '/auth/socket-token': { token: 'socket-token', expiresIn: 60 },
    '/scribe/sessions': { sessionId: 'sess-1', uploadAudioR2Prefix: 'p/' },
    '/scribe/sessions/{id}/consents': [],
  }
  const make = (path: string) =>
    Promise.resolve({
      data: responses[path] ?? null,
      response: { ok: path in responses, status: path in responses ? 200 : 404 },
    })
  return {
    api: {
      GET: vi.fn((path: string) => make(path)),
      POST: vi.fn((path: string) => make(path)),
      PATCH: vi.fn((path: string) => make(path)),
      DELETE: vi.fn((path: string) => make(path)),
    },
    call: async (p: Promise<{ data: unknown }>) => (await p).data,
  }
})

// Imported after mocks so they resolve the mocked modules.
import { io } from 'socket.io-client'
import { RecorderDock } from '@/components/desk-shell/RecorderDock'
import { ScribeProvider } from '@/features/scribe/ScribeProvider'
import { useScribeStore } from '@/features/scribe/scribe-store'

class FakeMediaRecorder {
  state = 'inactive'
  ondataavailable: ((e: unknown) => void) | null = null
  mimeType: string
  constructor(_stream: unknown, opts?: { mimeType?: string }) {
    this.mimeType = opts?.mimeType ?? 'audio/webm'
  }
  start() {
    this.state = 'recording'
  }
  stop() {
    this.state = 'inactive'
  }
  pause() {
    this.state = 'paused'
  }
  resume() {
    this.state = 'recording'
  }
  static isTypeSupported() {
    return true
  }
}

beforeAll(() => {
  ;(globalThis as Record<string, unknown>).MediaRecorder = FakeMediaRecorder
  Object.defineProperty(navigator, 'mediaDevices', {
    value: { getUserMedia: async () => ({ getTracks: () => [] }) },
    configurable: true,
  })
  Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true })
})

afterEach(() => {
  useScribeStore.getState().reset()
})

function fireSocket(event: string, ...args: unknown[]): void {
  ;(globalThis as Record<string, unknown> & { __fireSocket: (e: string, ...a: unknown[]) => void }).__fireSocket(
    event,
    ...args,
  )
}

function Wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return (
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="en" messages={{ scribe: scribeMessages, app: appMessages }}>
        <ScribeProvider>{children}</ScribeProvider>
      </NextIntlClientProvider>
    </QueryClientProvider>
  )
}

describe('RecorderDock — happy path', () => {
  it('starts a session through consent and renders streamed transcript deltas', async () => {
    render(
      <Wrapper>
        <RecorderDock />
      </Wrapper>,
    )

    // idle → start, as the live-class page's start button does (the dock
    // renders nothing while idle; it owns the consent dialog that follows).
    act(() => {
      useScribeStore.getState().requestStart()
    })

    // consent modal: agree, then start (allow cold dynamic import of RecorderDockActive + ScribeRuntime)
    fireEvent.click(await screen.findByRole('checkbox', undefined, { timeout: 10000 }))
    fireEvent.click(screen.getByRole('button', { name: /i agree/i }))

    // The recording pill appears once session + consents resolve and the recorder starts.
    await waitFor(() => expect(screen.getByText('Recording')).toBeInTheDocument(), { timeout: 10000 })

    // The /scribe socket connects; drive connect + a transcript delta through the stub.
    await waitFor(() => expect(io).toHaveBeenCalled())
    act(() => {
      fireSocket('connect')
      fireSocket('transcriptDelta', {
        sessionId: 'sess-1',
        sequence: 0,
        text: 'Hello class, today we cover fractions.',
        isFinal: true,
        startMs: 0,
        endMs: 2000,
        speakerLabel: 'Teacher',
      })
    })

    // The store holds the streamed transcript, and the dock's pill is on screen.
    await waitFor(() =>
      expect(useScribeStore.getState().transcript.map((entry) => entry.text)).toContain(
        'Hello class, today we cover fractions.',
      ),
    )
    expect(screen.getByRole('button', { name: /end lesson/i })).toBeInTheDocument()
  })
})
