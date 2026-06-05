import type { AuthUser } from '../../common/types/auth.types.js'

export interface RealtimeSocketData {
  user?: AuthUser
}

export const userRoom = (userId: string): string => `user:${userId}`
export const scribeSessionRoom = (sessionId: string): string =>
  `scribe:session:${sessionId}`

export const SOCKET_CORS = {
  origin: socketCorsOrigins(),
  credentials: true,
}

function socketCorsOrigins(): string[] {
  const raw = process.env.CORS_ALLOWED_ORIGINS ?? process.env.FRONTEND_PUBLIC_URL ?? 'http://localhost:3000'
  const origins = raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
  if (origins.includes('*')) throw new Error('CORS_ALLOWED_ORIGINS must never contain "*"')
  return origins
}
