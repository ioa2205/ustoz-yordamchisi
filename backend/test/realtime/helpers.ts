import { JwtService } from '@nestjs/jwt'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { Role } from '@prisma/client'
import { io, type Socket } from 'socket.io-client'
import supertest from 'supertest'
import { EnvService } from '../../src/config/env.service.js'
import { RedisAdapterService } from '../../src/modules/realtime/redis-adapter.service.js'
import type { RegisteredUser } from '../helpers/auth.helpers.js'

export async function listenWithRealtime(
  app: NestFastifyApplication,
): Promise<string> {
  await app.listen(0, '127.0.0.1')
  await app.get(RedisAdapterService).initialize()
  const address = app.getHttpServer().address()
  if (!address || typeof address === 'string') {
    throw new Error('Unable to resolve test app address')
  }
  return `http://127.0.0.1:${address.port}`
}

export async function issueSocketToken(
  app: NestFastifyApplication,
  accessToken: string,
): Promise<string> {
  const res = await supertest(app.getHttpServer())
    .post('/api/v1/auth/socket-token')
    .set('Authorization', `Bearer ${accessToken}`)
  if (res.status !== 200) {
    throw new Error(`socket-token failed: ${res.status} ${JSON.stringify(res.body)}`)
  }
  return res.body.token as string
}

export function makeExpiredSocketToken(
  app: NestFastifyApplication,
  user: RegisteredUser,
  role: Role,
): string {
  const jwt = app.get(JwtService)
  const env = app.get(EnvService)
  const accessClaims = jwt.decode(user.accessToken) as { sid?: string } | null
  if (!accessClaims?.sid) throw new Error('access token did not contain sid')
  return jwt.sign(
    {
      userId: user.userId,
      role,
      sessionId: accessClaims.sid,
      purpose: 'socket',
    },
    {
      secret: env.wsTokenSecret,
      expiresIn: -1,
      issuer: env.get('JWT_ISSUER'),
      audience: env.get('JWT_AUDIENCE'),
    },
  )
}

export function connectSocket(
  baseUrl: string,
  token: string,
  namespace = '',
): Socket {
  return io(`${baseUrl}${namespace}`, {
    auth: { token },
    reconnection: false,
    timeout: 2_000,
    transports: ['websocket'],
  })
}

export async function waitForEvent<T>(
  socket: Socket,
  event: string,
  timeoutMs = 5_000,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup()
      reject(new Error(`Timed out waiting for ${event}`))
    }, timeoutMs)
    const cleanup = () => {
      clearTimeout(timer)
      socket.off(event, onEvent)
      socket.off('connect_error', onError)
    }
    const onEvent = (payload: T) => {
      cleanup()
      resolve(payload)
    }
    const onError = (err: Error) => {
      cleanup()
      reject(err)
    }
    socket.once(event, onEvent)
    socket.once('connect_error', onError)
  })
}

export async function waitForConnectError(
  socket: Socket,
  timeoutMs = 2_000,
): Promise<Error> {
  return new Promise<Error>((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup()
      reject(new Error('Timed out waiting for connect_error'))
    }, timeoutMs)
    const cleanup = () => {
      clearTimeout(timer)
      socket.off('connect_error', onError)
      socket.off('connect', onConnect)
    }
    const onError = (err: Error) => {
      cleanup()
      resolve(err)
    }
    const onConnect = () => {
      cleanup()
      reject(new Error('Socket unexpectedly connected'))
    }
    socket.once('connect_error', onError)
    socket.once('connect', onConnect)
  })
}

export function emitWithAck<TResponse>(
  socket: Socket,
  event: string,
  payload: unknown,
  timeoutMs = 2_000,
): Promise<TResponse> {
  return new Promise<TResponse>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for ${event} ack`))
    }, timeoutMs)
    socket.emit(event, payload, (response: TResponse) => {
      clearTimeout(timer)
      resolve(response)
    })
  })
}
