import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { registerAndLogin } from '../helpers/auth.helpers.js'
import { auth, createAdmin, purgeAdminState } from '../helpers/admin.helpers.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

const START = '/api/v1/admin/impersonation/start'
const END = '/api/v1/admin/impersonation/end'

describe('Admin impersonation (e2e)', () => {
  let app: NestFastifyApplication

  beforeAll(async () => {
    app = await createTestApp()
  })
  beforeEach(async () => {
    await purgeAdminState(app)
  })
  afterAll(async () => {
    await app.close()
  })

  it('start → act-as → end cycle works and is audited', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const teacher = await registerAndLogin(app)

    const start = await supertest(app.getHttpServer())
      .post(START)
      .set(...auth(admin.accessToken))
      .send({ targetUserId: teacher.userId, reason: 'support: investigating ticket #42' })
    expect(start.status).toBe(200)
    expect(start.body.accessToken).toBeTruthy()
    expect(start.body.targetUser.id).toBe(teacher.userId)

    // The impersonation token resolves to the target user.
    const me = await supertest(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set(...auth(start.body.accessToken))
    expect(me.status).toBe(200)
    expect(me.body.user.email).toBe(teacher.email)

    // End uses the impersonation token context.
    const end = await supertest(app.getHttpServer())
      .post(END)
      .set(...auth(start.body.accessToken))
    expect(end.status).toBe(200)

    const prisma = app.get(PrismaService)
    const startRow = await prisma.adminAuditLog.findFirst({
      where: { action: 'user.impersonate.start' },
    })
    expect(startRow?.adminId).toBe(admin.userId)
    expect(startRow?.targetId).toBe(teacher.userId)
    const endRow = await prisma.adminAuditLog.findFirst({
      where: { action: 'user.impersonate.end' },
    })
    expect(endRow?.impersonating).toBe(teacher.userId)
  })

  it('cannot impersonate another admin', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const other = await createAdmin(app, 'ADMIN')
    const res = await supertest(app.getHttpServer())
      .post(START)
      .set(...auth(admin.accessToken))
      .send({ targetUserId: other.userId, reason: 'this should be blocked entirely' })
    expect(res.status).toBe(422)
    expect(res.body.error.code).toBe('IMPERSONATION_TARGET_INVALID')
  })

  it('cannot stack impersonation sessions', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const t1 = await registerAndLogin(app)
    const t2 = await registerAndLogin(app)

    const first = await supertest(app.getHttpServer())
      .post(START)
      .set(...auth(admin.accessToken))
      .send({ targetUserId: t1.userId, reason: 'first impersonation session' })
    expect(first.status).toBe(200)

    const second = await supertest(app.getHttpServer())
      .post(START)
      .set(...auth(admin.accessToken))
      .send({ targetUserId: t2.userId, reason: 'second impersonation session' })
    expect(second.status).toBe(409)
    expect(second.body.error.code).toBe('IMPERSONATION_IN_PROGRESS')
  })

  it('rejects a too-short reason', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const teacher = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .post(START)
      .set(...auth(admin.accessToken))
      .send({ targetUserId: teacher.userId, reason: 'short' })
    expect(res.status).toBe(400)
  })
})
