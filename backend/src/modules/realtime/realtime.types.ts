import type { AuthUser } from '../../common/types/auth.types.js'

export interface RealtimeSocketData {
  user?: AuthUser
}

export const userRoom = (userId: string): string => `user:${userId}`
export const scribeSessionRoom = (sessionId: string): string =>
  `scribe:session:${sessionId}`

export const SOCKET_CORS = {
  origin: ['http://localhost:3000'],
  credentials: true,
}
