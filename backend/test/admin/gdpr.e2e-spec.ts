import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { registerAndLogin } from '../helpers/auth.helpers.js'
import { auth, createAdmin, purgeAdminState } from '../helpers/admin.helpers.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

const GDPR = '/api/v1/admin/gdpr'

describe('Admin GDPR data-subject requests (e2e)', () => {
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

  it('starts an export — records a PENDING EXPORT request and enqueues a job', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const target = await registerAndLogin(app)

    const res = await supertest(app.getHttpServer())
      .post(`${GDPR}/users/${target.userId}/export`)
      .set(...auth(admin.accessToken))
    expect(res.status).toBe(200)
    expect(res.body.dsrId).toBeTruthy()
    expect(res.body.jobId).toBeTruthy()

    const prisma = app.get(PrismaService)
    const dsr = await prisma.dataSubjectRequest.findUnique({ where: { id: res.body.dsrId } })
    expect(dsr?.kind).toBe('EXPORT')
    expect(dsr?.status).toBe('PENDING')
    expect(dsr?.userId).toBe(target.userId)
  })

  it('scheduling a deletion creates a DELETE request and suspends the account', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const target = await registerAndLogin(app)

    const res = await supertest(app.getHttpServer())
      .post(`${GDPR}/users/${target.userId}/delete`)
      .set(...auth(admin.accessToken))
    expect(res.status).toBe(200)
    expect(res.body.dsrId).toBeTruthy()
    expect(new Date(res.body.scheduledFor).getTime()).toBeGreaterThan(Date.now())

    const prisma = app.get(PrismaService)
    const dsr = await prisma.dataSubjectRequest.findUnique({ where: { id: res.body.dsrId } })
    expect(dsr?.kind).toBe('DELETE')
    expect(dsr?.status).toBe('PENDING')

    // The account is suspended for the duration of the grace window.
    const user = await prisma.user.findUnique({ where: { id: target.userId } })
    expect(user?.status).toBe('SUSPENDED')
  })

  it('rejects a second pending deletion for the same user', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const target = await registerAndLogin(app)

    const first = await supertest(app.getHttpServer())
      .post(`${GDPR}/users/${target.userId}/delete`)
      .set(...auth(admin.accessToken))
    expect(first.status).toBe(200)

    const second = await supertest(app.getHttpServer())
      .post(`${GDPR}/users/${target.userId}/delete`)
      .set(...auth(admin.accessToken))
    expect(second.status).toBe(409)
    expect(second.body.error.code).toBe('CONFLICT')
  })

  it('cancels a pending request and lists it by status', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const target = await registerAndLogin(app)

    // A DELETE request stays PENDING until the daily `gdpr-delete` cron — unlike
    // an EXPORT, whose job the in-process worker would pick up immediately.
    const start = await supertest(app.getHttpServer())
      .post(`${GDPR}/users/${target.userId}/delete`)
      .set(...auth(admin.accessToken))
    expect(start.status).toBe(200)

    const cancel = await supertest(app.getHttpServer())
      .post(`${GDPR}/requests/${start.body.dsrId}/cancel`)
      .set(...auth(admin.accessToken))
    expect(cancel.status).toBe(200)
    expect(cancel.body.status).toBe('CANCELLED')

    const list = await supertest(app.getHttpServer())
      .get(`${GDPR}/requests?status=cancelled`)
      .set(...auth(admin.accessToken))
    expect(list.status).toBe(200)
    expect(list.body.some((r: { id: string }) => r.id === start.body.dsrId)).toBe(true)
    expect(list.body.every((r: { status: string }) => r.status === 'CANCELLED')).toBe(true)
  })

  it('denies a non-admin user', async () => {
    const teacher = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .get(`${GDPR}/requests`)
      .set(...auth(teacher.accessToken))
    expect(res.status).toBe(403)
  })
})
