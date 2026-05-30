import { EventEmitter } from 'node:events'

export interface UserRealtimeEvent {
  userId: string
  event: string
  payload: Record<string, unknown>
}

const emitter = new EventEmitter()

export function emitUserRealtimeEvent(event: UserRealtimeEvent): void {
  emitter.emit('user-event', event)
}

export function onUserRealtimeEvent(listener: (event: UserRealtimeEvent) => void): void {
  emitter.on('user-event', listener)
}
