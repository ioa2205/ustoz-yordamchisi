import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { registerAndLogin } from '../helpers/auth.helpers.js'
import { auth, createAdmin, purgeAdminState } from '../helpers/admin.helpers.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

describe('Admin audit log (e2e)', () => {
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

  it('a write endpoint produces exactly one audit row', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const target = await registerAndLogin(app)

    const res = await supertest(app.getHttpServer())
      .post(`/api/v1/admin/users/${target.userId}/suspend`)
      .set(...auth(admin.accessToken))
      .send({ reason: 'abuse: spam' })
    expect(res.status).toBe(200)

    const prisma = app.get(PrismaService)
    const rows = await prisma.adminAuditLog.findMany({ where: { action: 'user.suspend' } })
    expect(rows.length).toBe(1)
    expect(rows[0]?.targetId).toBe(target.userId)
    expect(rows[0]?.targetType).toBe('User')
    expect(rows[0]?.reason).toBe('abuse: spam')
    expect(rows[0]?.adminId).toBe(admin.userId)
  })

  it('a read endpoint produces no audit row', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    await supertest(app.getHttpServer())
      .get('/api/v1/admin/users')
      .set(...auth(admin.accessToken))

    const prisma = app.get(PrismaService)
    expect(await prisma.adminAuditLog.count()).toBe(0)
  })

  it('AdminAuditLog is append-only — UPDATE and DELETE are rejected', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const target = await registerAndLogin(app)
    await supertest(app.getHttpServer())
      .post(`/api/v1/admin/users/${target.userId}/suspend`)
      .set(...auth(admin.accessToken))
      .send({ reason: 'abuse' })

    const prisma = app.get(PrismaService)
    await expect(
      prisma.$executeRawUnsafe(`UPDATE "AdminAuditLog" SET reason = 'hacked'`),
    ).rejects.toThrow()
    await expect(
      prisma.$executeRawUnsafe(`DELETE FROM "AdminAuditLog"`),
    ).rejects.toThrow()
    expect(await prisma.adminAuditLog.count()).toBe(1)
  })

  it('search and action-count endpoints return the recorded actions', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const target = await registerAndLogin(app)
    await supertest(app.getHttpServer())
      .post(`/api/v1/admin/users/${target.userId}/suspend`)
      .set(...auth(admin.accessToken))
      .send({ reason: 'abuse' })

    const search = await supertest(app.getHttpServer())
      .get('/api/v1/admin/audit?action=user.*')
      .set(...auth(admin.accessToken))
    expect(search.status).toBe(200)
    expect(search.body.data.length).toBeGreaterThanOrEqual(1)

    const actions = await supertest(app.getHttpServer())
      .get('/api/v1/admin/audit/actions')
      .set(...auth(admin.accessToken))
    expect(actions.status).toBe(200)
    expect(actions.body.some((a: { action: string }) => a.action === 'user.suspend')).toBe(true)
  })
})
