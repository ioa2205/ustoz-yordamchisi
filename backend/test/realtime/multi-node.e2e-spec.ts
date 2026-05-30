import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'
import {
  connectSocket,
  emitWithAck,
  issueSocketToken,
  listenWithRealtime,
  waitForEvent,
} from './helpers.js'

describe('Realtime multi-node Redis fan-out (e2e)', () => {
  let app1: NestFastifyApplication
  let app2: NestFastifyApplication
  let baseUrl1: string
  let baseUrl2: string
  let prisma: PrismaService

  beforeAll(async () => {
    vi.useRealTimers()
    app1 = await createTestApp()
    app2 = await createTestApp()
    baseUrl1 = await listenWithRealtime(app1)
    baseUrl2 = await listenWithRealtime(app2)
    prisma = app1.get(PrismaService)
  })

  beforeEach(async () => {
    await purgeAuthState(app1)
  })

  afterAll(async () => {
    await Promise.allSettled([app1?.close(), app2?.close()])
  })

  it('delivers room events across two backend instances', async () => {
    const user = await registerAndLogin(app1)
    const session = await prisma.classSession.create({
      data: { teacherId: user.userId, startedAt: new Date() },
      select: { id: true },
    })
    await prisma.classSessionConsent.create({
      data: {
        sessionId: session.id,
        consentVersion: '2026-01-15',
        acceptedAt: new Date(),
        ipAddress: '127.0.0.1',
        userAgent: 'vitest',
      },
    })
    const token = await issueSocketToken(app1, user.accessToken)
    const socket1 = connectSocket(baseUrl1, token, '/scribe')
    const socket2 = connectSocket(baseUrl2, token, '/scribe')

    try {
      const ack2 = await emitWithAck<{ ok: boolean }>(socket2, 'joinSession', {
        sessionId: session.id,
      })
      expect(ack2).toEqual({ ok: true, room: `scribe:session:${session.id}` })

      const joinedOnNode2 = waitForEvent<{ userId: string; sessionId: string }>(
        socket2,
        'participantJoined',
        7_500,
      )
      const ack1 = await emitWithAck<{ ok: boolean }>(socket1, 'joinSession', {
        sessionId: session.id,
      })
      expect(ack1).toEqual({ ok: true, room: `scribe:session:${session.id}` })
      await expect(joinedOnNode2).resolves.toMatchObject({
        userId: user.userId,
        sessionId: session.id,
      })
    } finally {
      socket1.close()
      socket2.close()
    }
  })
})
