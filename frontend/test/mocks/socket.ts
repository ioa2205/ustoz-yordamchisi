import { vi } from 'vitest'

type Handler = (...args: unknown[]) => void

/**
 * Minimal stand-in for a `socket.io-client` Socket. Implements the subset the
 * app uses (`on`/`off`/`once`/`emit`/`connect`/`disconnect`/`connected`) and
 * adds a test-only `serverEmit` to push a "server" event to registered
 * handlers — the same pattern `scribe/widget.spec.tsx` rolls inline, extracted
 * here for reuse by ClassScribe / job-socket tests.
 */
export class MockSocket {
  connected = false
  readonly emitted: { event: string; args: unknown[] }[] = []
  private readonly handlers = new Map<string, Set<Handler>>()

  on = vi.fn((event: string, cb: Handler): this => {
    if (!this.handlers.has(event)) this.handlers.set(event, new Set())
    this.handlers.get(event)!.add(cb)
    return this
  })

  once = vi.fn((event: string, cb: Handler): this => {
    const wrapped: Handler = (...args) => {
      this.off(event, wrapped)
      cb(...args)
    }
    return this.on(event, wrapped)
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

  /** Test-only: fire `event` to everything registered via `on`/`once`. */
  serverEmit(event: string, ...args: unknown[]): void {
    for (const cb of this.handlers.get(event) ?? []) cb(...args)
  }

  /** Most recent payload emitted for `event`, for assertions. */
  lastEmit(event: string): unknown[] | undefined {
    return [...this.emitted].reverse().find((e) => e.event === event)?.args
  }
}

/**
 * Factory returning a mock socket and an `io()` stand-in that always returns it.
 * Use with `vi.hoisted` so it can be referenced inside the mock factory:
 *
 * ```ts
 * const sock = vi.hoisted(() => require('../mocks/socket').mockSocketIoClient())
 * vi.mock('socket.io-client', () => ({ io: sock.io, default: sock.io }))
 * // drive the component: sock.socket.serverEmit('transcriptDelta', { text: 'hi' })
 * ```
 */
export function mockSocketIoClient(): { socket: MockSocket; io: ReturnType<typeof vi.fn> } {
  const socket = new MockSocket()
  const io = vi.fn(() => socket)
  return { socket, io }
}
