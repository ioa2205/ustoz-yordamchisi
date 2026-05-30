import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { UserStatus } from '@prisma/client'
import { createTestApp } from '../helpers/create-test-app.js'
import { registerAndLogin } from '../helpers/auth.helpers.js'
import { auth, createAdmin, purgeAdminState } from '../helpers/admin.helpers.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

/**
 * Exercises POST /api/v1/admin/users/bulk for both execution modes:
 *  - inline  (≤ 50 ids) — the lifecycle action + per-user audit rows are applied
 *    synchronously within the request, so we assert right after the 200.
 *  - queued  (> 50 ids) — `AdminQueueProcessor.handleBulkUserAction` runs the
 *    action in-process (WORKER_MODE=both) and writes the per-user audit rows
 *    itself; we poll Prisma for the applied state with a bounded deadline.
 *
 * Plus the two permission gates: a route-level 403 (role lacking `users:read`)
 * and a service-level 403 (role with `users:read` but lacking `users:suspend`).
 */
describe('Admin bulk actions (e2e)', () => {
  let app: NestFastifyApplication
  let prisma: PrismaService

  beforeAll(async () => {
    app = await createTestApp()
    prisma = app.get(PrismaService)
  })
  // purgeAdminState drains the admin BullMQ queue first, so any queued job from
  // a prior test settles before its audit rows / users are cleaned up.
  beforeEach(async () => {
    await purgeAdminState(app)
  })
  afterAll(async () => {
    await app.close()
  })

  /** Poll until `predicate` is truthy or the deadline elapses. */
  const waitFor = async (
    predicate: () => Promise<boolean>,
    timeoutMs = 10_000,
  ): Promise<boolean> => {
    const deadline = Date.now() + timeoutMs
    // eslint-disable-next-line no-constant-condition
    while (true) {
      if (await predicate()) return true
      if (Date.now() >= deadline) return false
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
  }

  const statusOf = async (userId: string): Promise<UserStatus | undefined> =>
    (await prisma.user.findUnique({ where: { id: userId }, select: { status: true } }))?.status

  it('inline suspend applies SUSPENDED to all targets and writes per-user audit rows', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const t1 = await registerAndLogin(app)
    const t2 = await registerAndLogin(app)
    const t3 = await registerAndLogin(app)
    const ids = [t1.userId, t2.userId, t3.userId]

    const res = await supertest(app.getHttpServer())
      .post('/api/v1/admin/users/bulk')
      .set(...auth(admin.accessToken))
      .send({ ids, action: 'suspend', reason: 'inline bulk suspend' })

    expect(res.status).toBe(200)
    expect(res.body.mode).toBe('inline')
    expect(res.body.action).toBe('suspend')
    expect(res.body.count).toBe(3)
    expect(Array.isArray(res.body.results)).toBe(true)
    expect(res.body.results.every((r: { ok: boolean }) => r.ok)).toBe(true)

    // Inline path mutates the rows before responding — assert directly.
    for (const id of ids) {
      expect(await statusOf(id)).toBe(UserStatus.SUSPENDED)
    }

    // One per-user audit row per target (action `user.bulk.suspend`) plus the
    // `user.bulk` summary row, all attributed to the acting admin.
    const perUser = await prisma.adminAuditLog.findMany({
      where: { action: 'user.bulk.suspend', targetId: { in: ids } },
    })
    expect(perUser.length).toBe(3)
    expect(perUser.every((row) => row.adminId === admin.userId)).toBe(true)
    expect(perUser.every((row) => row.targetType === 'User')).toBe(true)

    const summary = await prisma.adminAuditLog.findFirst({
      where: { action: 'user.bulk', adminId: admin.userId },
    })
    expect(summary).not.toBeNull()
  })

  it('inline unsuspend returns a suspended user to ACTIVE', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const target = await registerAndLogin(app)

    // Suspend first so unsuspend has something to revert.
    await prisma.user.update({
      where: { id: target.userId },
      data: { status: UserStatus.SUSPENDED },
    })

    const res = await supertest(app.getHttpServer())
      .post('/api/v1/admin/users/bulk')
      .set(...auth(admin.accessToken))
      .send({ ids: [target.userId], action: 'unsuspend', reason: 'inline unsuspend' })

    expect(res.status).toBe(200)
    expect(res.body.mode).toBe('inline')
    expect(res.body.action).toBe('unsuspend')

    expect(await statusOf(target.userId)).toBe(UserStatus.ACTIVE)

    const audit = await prisma.adminAuditLog.findFirst({
      where: { action: 'user.bulk.unsuspend', targetId: target.userId },
    })
    expect(audit).not.toBeNull()
  })

  it('inline force_logout revokes sessions without changing status', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const target = await registerAndLogin(app)

    // The target's access token works before force-logout.
    let me = await supertest(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set(...auth(target.accessToken))
    expect(me.status).toBe(200)

    const res = await supertest(app.getHttpServer())
      .post('/api/v1/admin/users/bulk')
      .set(...auth(admin.accessToken))
      .send({ ids: [target.userId], action: 'force_logout', reason: 'inline force logout' })

    expect(res.status).toBe(200)
    expect(res.body.mode).toBe('inline')
    expect(res.body.action).toBe('force_logout')

    // force_logout leaves the account ACTIVE but kills live sessions.
    expect(await statusOf(target.userId)).toBe(UserStatus.ACTIVE)
    me = await supertest(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set(...auth(target.accessToken))
    expect(me.status).toBe(401)
  })

  it('queued suspend (> 50 ids) is processed in-process and applies SUSPENDED to real targets', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const t1 = await registerAndLogin(app)
    const t2 = await registerAndLogin(app)
    const t3 = await registerAndLogin(app)
    const realIds = [t1.userId, t2.userId, t3.userId]

    // Pad past the 50-id inline threshold with non-existent ids; the processor
    // handles missing users gracefully (writes `.failed` audit rows). targetId
    // is a plain String column (no FK), so synthetic ids are safe.
    const padding = Array.from({ length: 51 }, (_, i) => `missing-bulk-${i}-${Date.now()}`)
    const ids = [...realIds, ...padding]

    const res = await supertest(app.getHttpServer())
      .post('/api/v1/admin/users/bulk')
      .set(...auth(admin.accessToken))
      .send({ ids, action: 'suspend', reason: 'queued bulk suspend' })

    expect(res.status).toBe(200)
    expect(res.body.mode).toBe('queued')
    expect(res.body.action).toBe('suspend')
    expect(res.body.count).toBe(ids.length)
    expect(res.body.jobId).toBeTruthy()

    // The worker runs asynchronously — poll until every real target is SUSPENDED.
    const applied = await waitFor(async () => {
      const rows = await prisma.user.findMany({
        where: { id: { in: realIds } },
        select: { status: true },
      })
      return rows.length === realIds.length && rows.every((r) => r.status === UserStatus.SUSPENDED)
    })
    expect(applied).toBe(true)

    // The processor writes its own per-user audit rows (one per real target).
    const audited = await waitFor(async () => {
      const rows = await prisma.adminAuditLog.findMany({
        where: { action: 'user.bulk.suspend', targetId: { in: realIds } },
        select: { id: true },
      })
      return rows.length === realIds.length
    })
    expect(audited).toBe(true)

    const auditRows = await prisma.adminAuditLog.findMany({
      where: { action: 'user.bulk.suspend', targetId: { in: realIds } },
    })
    expect(auditRows.every((row) => row.adminId === admin.userId)).toBe(true)
    expect(auditRows.every((row) => row.targetType === 'User')).toBe(true)
  })

  it('rejects an empty id list with 400', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')

    const res = await supertest(app.getHttpServer())
      .post('/api/v1/admin/users/bulk')
      .set(...auth(admin.accessToken))
      .send({ ids: [], action: 'suspend', reason: 'no targets' })

    expect(res.status).toBe(400)
  })

  it('rejects an unknown action with 400', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const target = await registerAndLogin(app)

    const res = await supertest(app.getHttpServer())
      .post('/api/v1/admin/users/bulk')
      .set(...auth(admin.accessToken))
      .send({ ids: [target.userId], action: 'delete', reason: 'not a valid action' })

    expect(res.status).toBe(400)
  })

  it('a role without users:read is blocked at the route guard (403)', async () => {
    // TEACHER holds none of the admin permissions, so the route-level
    // `@RequirePermission('users:read')` floor rejects before the service runs.
    const teacher = await createAdmin(app, 'TEACHER')
    const target = await registerAndLogin(app)

    const res = await supertest(app.getHttpServer())
      .post('/api/v1/admin/users/bulk')
      .set(...auth(teacher.accessToken))
      .send({ ids: [target.userId], action: 'suspend', reason: 'should be denied' })

    expect(res.status).toBe(403)
    // The target is untouched.
    expect(await statusOf(target.userId)).toBe(UserStatus.ACTIVE)
  })

  it('a role with users:read but not users:suspend is blocked in the service (403)', async () => {
    // PRODUCT_VIEWER has `users:read` (passes the route guard) but lacks
    // `users:suspend`, so the action-specific check inside the service rejects.
    const viewer = await createAdmin(app, 'PRODUCT_VIEWER')
    const target = await registerAndLogin(app)

    const res = await supertest(app.getHttpServer())
      .post('/api/v1/admin/users/bulk')
      .set(...auth(viewer.accessToken))
      .send({ ids: [target.userId], action: 'suspend', reason: 'should be denied' })

    expect(res.status).toBe(403)
    expect(await statusOf(target.userId)).toBe(UserStatus.ACTIVE)
  })

  it('requires authentication (401)', async () => {
    const target = await registerAndLogin(app)

    const res = await supertest(app.getHttpServer())
      .post('/api/v1/admin/users/bulk')
      .send({ ids: [target.userId], action: 'suspend', reason: 'no auth' })

    expect(res.status).toBe(401)
  })
})
