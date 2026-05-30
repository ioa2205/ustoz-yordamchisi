import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { Role } from '@prisma/client'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'
import {
  connectSocket,
  issueSocketToken,
  listenWithRealtime,
  makeExpiredSocketToken,
  waitForConnectError,
  waitForEvent,
} from './helpers.js'

describe('Realtime connection auth (e2e)', () => {
  let app: NestFastifyApplication
  let baseUrl: string

  beforeAll(async () => {
    vi.useRealTimers()
    app = await createTestApp()
    baseUrl = await listenWithRealtime(app)
  })

  beforeEach(async () => {
    await purgeAuthState(app)
  })

  afterAll(async () => {
    await app?.close()
  })

  it('rejects connections without a socket token', async () => {
    const socket = connectSocket(baseUrl, '')
    const err = await waitForConnectError(socket)
    expect(err.message).toBe('UNAUTHORIZED')
    socket.close()
  })

  it('accepts a valid socket token and emits welcome', async () => {
    const user = await registerAndLogin(app)
    const token = await issueSocketToken(app, user.accessToken)
    const socket = connectSocket(baseUrl, token)
    const welcome = await waitForEvent<{ userId: string; namespace: string }>(
      socket,
      'welcome',
    )
    expect(welcome).toMatchObject({ userId: user.userId, namespace: '/' })
    socket.close()
  })

  it('rejects expired socket tokens', async () => {
    const user = await registerAndLogin(app)
    const token = makeExpiredSocketToken(app, user, Role.TEACHER)
    const socket = connectSocket(baseUrl, token)
    const err = await waitForConnectError(socket)
    expect(err.message).toBe('UNAUTHORIZED')
    socket.close()
  })
})
