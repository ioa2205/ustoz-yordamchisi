import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { registerAndLogin, uniqueEmail } from '../helpers/auth.helpers.js'
import { auth, createAdmin, purgeAdminState } from '../helpers/admin.helpers.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

describe('Admin users (e2e)', () => {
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

  it('lists and filters users', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    await registerAndLogin(app)

    const all = await supertest(app.getHttpServer())
      .get('/api/v1/admin/users?limit=10')
      .set(...auth(admin.accessToken))
    expect(all.status).toBe(200)
    expect(Array.isArray(all.body.data)).toBe(true)

    const filtered = await supertest(app.getHttpServer())
      .get('/api/v1/admin/users?role=SUPERADMIN')
      .set(...auth(admin.accessToken))
    expect(filtered.status).toBe(200)
    expect(filtered.body.data.every((u: { role: string }) => u.role === 'SUPERADMIN')).toBe(true)
  })

  it('suspend revokes the target user’s sessions', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const target = await registerAndLogin(app)

    // The target's token works before suspension.
    let me = await supertest(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set(...auth(target.accessToken))
    expect(me.status).toBe(200)

    const suspend = await supertest(app.getHttpServer())
      .post(`/api/v1/admin/users/${target.userId}/suspend`)
      .set(...auth(admin.accessToken))
      .send({ reason: 'abuse: spam' })
    expect(suspend.status).toBe(200)

    // After suspension the existing access token is rejected.
    me = await supertest(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set(...auth(target.accessToken))
    expect(me.status).toBe(401)
  })

  it('DELETE schedules a deletion instead of hard-deleting', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const target = await registerAndLogin(app)

    const res = await supertest(app.getHttpServer())
      .delete(`/api/v1/admin/users/${target.userId}`)
      .set(...auth(admin.accessToken))
    expect(res.status).toBe(200)
    expect(res.body.dsrId).toBeTruthy()

    const prisma = app.get(PrismaService)
    // The user row still exists.
    expect(await prisma.user.findUnique({ where: { id: target.userId } })).not.toBeNull()
    // A pending DELETE request was created.
    const dsr = await prisma.dataSubjectRequest.findFirst({
      where: { userId: target.userId, kind: 'DELETE', status: 'PENDING' },
    })
    expect(dsr).not.toBeNull()
  })

  it('a bulk action over 50 ids is queued, not run inline', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const ids = Array.from({ length: 51 }, () => uniqueEmail('id'))

    const res = await supertest(app.getHttpServer())
      .post('/api/v1/admin/users/bulk')
      .set(...auth(admin.accessToken))
      .send({ ids, action: 'suspend', reason: 'bulk suspend test' })
    expect(res.status).toBe(200)
    expect(res.body.mode).toBe('queued')
    expect(res.body.jobId).toBeTruthy()
  })

  it('a small bulk action runs inline', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const t1 = await registerAndLogin(app)
    const t2 = await registerAndLogin(app)

    const res = await supertest(app.getHttpServer())
      .post('/api/v1/admin/users/bulk')
      .set(...auth(admin.accessToken))
      .send({ ids: [t1.userId, t2.userId], action: 'suspend', reason: 'small bulk test' })
    expect(res.status).toBe(200)
    expect(res.body.mode).toBe('inline')
    expect(res.body.count).toBe(2)
  })
})
