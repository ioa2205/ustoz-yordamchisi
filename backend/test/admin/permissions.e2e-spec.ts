import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { registerAndLogin } from '../helpers/auth.helpers.js'
import { auth, createAdmin, purgeAdminState } from '../helpers/admin.helpers.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

const USERS = '/api/v1/admin/users'

describe('Admin permission gating (e2e)', () => {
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

  it('denies a non-admin user (no users:read)', async () => {
    const teacher = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer()).get(USERS).set(...auth(teacher.accessToken))
    expect(res.status).toBe(403)
  })

  it('a SUPERADMIN bypasses every permission check', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const res = await supertest(app.getHttpServer()).get(USERS).set(...auth(admin.accessToken))
    expect(res.status).toBe(200)

    const whoami = await supertest(app.getHttpServer())
      .get('/api/v1/admin/whoami')
      .set(...auth(admin.accessToken))
    expect(whoami.status).toBe(200)
    expect(whoami.body.role).toBe('SUPERADMIN')
    expect(whoami.body.permissions.length).toBeGreaterThan(0)
    expect(whoami.body.impersonating).toBeNull()
  })

  it('a time-limited grant unlocks an endpoint; an expired grant does not', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const teacher = await registerAndLogin(app)

    // Before the grant — denied.
    let res = await supertest(app.getHttpServer()).get(USERS).set(...auth(teacher.accessToken))
    expect(res.status).toBe(403)

    // Grant `users:read` via the admin API.
    const grant = await supertest(app.getHttpServer())
      .post('/api/v1/admin/permissions/grants')
      .set(...auth(admin.accessToken))
      .send({
        granteeId: teacher.userId,
        permissionKey: 'users:read',
        expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        reason: 'temporary access for an e2e test',
      })
    expect(grant.status).toBe(200)

    // After the grant — allowed.
    res = await supertest(app.getHttpServer()).get(USERS).set(...auth(teacher.accessToken))
    expect(res.status).toBe(200)

    // Expire the grant — denied again.
    const prisma = app.get(PrismaService)
    await prisma.adminGrant.updateMany({
      where: { granteeId: teacher.userId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    })
    res = await supertest(app.getHttpServer()).get(USERS).set(...auth(teacher.accessToken))
    expect(res.status).toBe(403)
  })

  it('rejects a grant longer than 24 hours', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const teacher = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/admin/permissions/grants')
      .set(...auth(admin.accessToken))
      .send({
        granteeId: teacher.userId,
        permissionKey: 'users:read',
        expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        reason: 'too long',
      })
    expect(res.status).toBe(422)
  })

  it('an admin cannot grant permissions to themselves', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/admin/permissions/grants')
      .set(...auth(admin.accessToken))
      .send({
        granteeId: admin.userId,
        permissionKey: 'users:read',
        expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        reason: 'self grant attempt',
      })
    expect(res.status).toBe(403)
    expect(res.body.error.code).toBe('SELF_MODIFICATION_DENIED')
  })
})
