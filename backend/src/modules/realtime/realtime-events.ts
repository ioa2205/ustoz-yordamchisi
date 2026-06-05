import { EventEmitter } from 'node:events'

export interface UserRealtimeEvent {
  userId: string
  event: string
  payload: Record<string, unknown>
}

const emitter = new EventEmitter()

export function emitUserRealtimeEvent(event: UserRealtimeEvent): void {
  // Realtime fan-out is best-effort. A listener failure — e.g. the Socket.IO
  // Redis adapter publishing while the connection is closing during shutdown —
  // must never propagate back into the request or background job that produced
  // the event (it would surface as an unhandled error). Swallow it; clients
  // recover via reconnect/refetch.
  try {
    emitter.emit('user-event', event)
  } catch {
    /* best-effort: drop the event rather than crash the caller */
  }
}

export function onUserRealtimeEvent(listener: (event: UserRealtimeEvent) => void): void {
  emitter.on('user-event', listener)
}
