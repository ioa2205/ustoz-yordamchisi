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
} from './helpers.js'

describe('Realtime scribe authorization (e2e)', () => {
  let app: NestFastifyApplication
  let baseUrl: string
  let prisma: PrismaService

  beforeAll(async () => {
    vi.useRealTimers()
    app = await createTestApp()
    baseUrl = await listenWithRealtime(app)
    prisma = app.get(PrismaService)
  })

  beforeEach(async () => {
    await purgeAuthState(app)
  })

  afterAll(async () => {
    await app?.close()
  })

  it("returns an error when joining a session you don't own", async () => {
    const owner = await registerAndLogin(app)
    const intruder = await registerAndLogin(app)
    const session = await prisma.classSession.create({
      data: { teacherId: owner.userId, startedAt: new Date() },
      select: { id: true },
    })
    const token = await issueSocketToken(app, intruder.accessToken)
    const socket = connectSocket(baseUrl, token, '/scribe')

    try {
      const ack = await emitWithAck<{ ok: false; error: string }>(
        socket,
        'joinSession',
        { sessionId: session.id },
      )
      expect(ack).toEqual({ ok: false, error: 'FORBIDDEN' })
    } finally {
      socket.close()
    }
  })
})
