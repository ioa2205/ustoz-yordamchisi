import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { registerAndLogin, uniqueEmail } from '../helpers/auth.helpers.js'
import { auth, createAdmin, purgeAdminState } from '../helpers/admin.helpers.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

/**
 * Extends `users.e2e-spec.ts` (which covers list+role-filter, POST suspend,
 * DELETE schedule, bulk queued/inline) with the rest of `AdminUsersService` and
 * the user-scoped support endpoints: detailed fetch, PATCH lifecycle/role
 * transitions, notes CRUD, saved views CRUD + ownership, search/filter variants
 * and bulk inline edge cases. Uses a SUPERADMIN to bypass per-field permission
 * gating so the focus stays on service behaviour.
 */
describe('Admin users management (e2e)', () => {
  let app: NestFastifyApplication
  let prisma: PrismaService

  beforeAll(async () => {
    app = await createTestApp()
    prisma = app.get(PrismaService)
  })
  beforeEach(async () => {
    await purgeAdminState(app)
  })
  afterAll(async () => {
    await app.close()
  })

  // ─── Detailed fetch ───────────────────────────────────────────────────────

  it('GET /:id returns the full user detail with counts and sessions', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const target = await registerAndLogin(app)

    const res = await supertest(app.getHttpServer())
      .get(`/api/v1/admin/users/${target.userId}`)
      .set(...auth(admin.accessToken))
    expect(res.status).toBe(200)
    expect(res.body.id).toBe(target.userId)
    expect(res.body.email).toBe(target.email)
    expect(res.body.role).toBe('TEACHER')
    expect(res.body.status).toBe('ACTIVE')
    // Aggregated counts are present and numeric.
    expect(res.body.counts).toMatchObject({
      classrooms: expect.any(Number),
      students: expect.any(Number),
      lessonPlans: expect.any(Number),
      aiCalls30d: expect.any(Number),
    })
    // The target logged in during registration, so there is at least one session.
    expect(Array.isArray(res.body.recentSessions)).toBe(true)
    expect(res.body.recentSessions.length).toBeGreaterThanOrEqual(1)
    expect(res.body.pendingDeletionAt).toBeNull()
  })

  it('GET /:id returns 404 for an unknown user id', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const res = await supertest(app.getHttpServer())
      .get('/api/v1/admin/users/usr_does_not_exist')
      .set(...auth(admin.accessToken))
    expect(res.status).toBe(404)
    expect(res.body.error.code).toBe('NOT_FOUND')
  })

  it('GET /:id/sessions and /:id/timeline return arrays for a real user', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const target = await registerAndLogin(app)

    const sessions = await supertest(app.getHttpServer())
      .get(`/api/v1/admin/users/${target.userId}/sessions`)
      .set(...auth(admin.accessToken))
    expect(sessions.status).toBe(200)
    expect(Array.isArray(sessions.body)).toBe(true)
    expect(sessions.body.length).toBeGreaterThanOrEqual(1)

    const timeline = await supertest(app.getHttpServer())
      .get(`/api/v1/admin/users/${target.userId}/timeline?limit=10`)
      .set(...auth(admin.accessToken))
    expect(timeline.status).toBe(200)
    expect(Array.isArray(timeline.body.data)).toBe(true)
    expect(timeline.body.pageInfo).toHaveProperty('nextCursor')
  })

  // ─── PATCH: status transitions ──────────────────────────────────────────────

  it('PATCH status ACTIVE -> SUSPENDED suspends and logs the user out', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const target = await registerAndLogin(app)

    const res = await supertest(app.getHttpServer())
      .patch(`/api/v1/admin/users/${target.userId}`)
      .set(...auth(admin.accessToken))
      .send({ status: 'SUSPENDED' })
    expect(res.status).toBe(200)
    expect(res.body.status).toBe('SUSPENDED')

    // Moving out of ACTIVE revokes live sessions.
    const me = await supertest(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set(...auth(target.accessToken))
    expect(me.status).toBe(401)
  })

  it('PATCH status SUSPENDED -> ACTIVE re-activates the user', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const target = await registerAndLogin(app)

    await prisma.user.update({
      where: { id: target.userId },
      data: { status: 'SUSPENDED' },
    })

    const res = await supertest(app.getHttpServer())
      .patch(`/api/v1/admin/users/${target.userId}`)
      .set(...auth(admin.accessToken))
      .send({ status: 'ACTIVE' })
    expect(res.status).toBe(200)
    expect(res.body.status).toBe('ACTIVE')
  })

  it('PATCH rejects a disallowed status transition with 422', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const target = await registerAndLogin(app)

    // DEACTIVATED -> SUSPENDED is not in ALLOWED_TRANSITIONS.
    await prisma.user.update({
      where: { id: target.userId },
      data: { status: 'DEACTIVATED' },
    })

    const res = await supertest(app.getHttpServer())
      .patch(`/api/v1/admin/users/${target.userId}`)
      .set(...auth(admin.accessToken))
      .send({ status: 'SUSPENDED' })
    expect(res.status).toBe(422)
    expect(res.body.error.code).toBe('INVALID_STATE_TRANSITION')
  })

  it('PATCH with an empty body fails validation', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const target = await registerAndLogin(app)

    const res = await supertest(app.getHttpServer())
      .patch(`/api/v1/admin/users/${target.userId}`)
      .set(...auth(admin.accessToken))
      .send({})
    expect(res.status).toBe(400)
  })

  // ─── PATCH: role + profile ──────────────────────────────────────────────────

  it('PATCH updates role and fullName', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const target = await registerAndLogin(app)

    const res = await supertest(app.getHttpServer())
      .patch(`/api/v1/admin/users/${target.userId}`)
      .set(...auth(admin.accessToken))
      .send({ role: 'SUPPORT', fullName: 'Renamed Teacher' })
    expect(res.status).toBe(200)
    expect(res.body.role).toBe('SUPPORT')
    expect(res.body.fullName).toBe('Renamed Teacher')

    const row = await prisma.user.findUnique({ where: { id: target.userId } })
    expect(row?.role).toBe('SUPPORT')
  })

  it('PATCH refuses to let an admin change their own role', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')

    const res = await supertest(app.getHttpServer())
      .patch(`/api/v1/admin/users/${admin.userId}`)
      .set(...auth(admin.accessToken))
      .send({ role: 'TEACHER' })
    expect(res.status).toBe(403)
    expect(res.body.error.code).toBe('SELF_MODIFICATION_DENIED')
  })

  // ─── POST lifecycle endpoints ───────────────────────────────────────────────

  it('POST unsuspend moves a SUSPENDED user back to ACTIVE', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const target = await registerAndLogin(app)
    await prisma.user.update({
      where: { id: target.userId },
      data: { status: 'SUSPENDED' },
    })

    const res = await supertest(app.getHttpServer())
      .post(`/api/v1/admin/users/${target.userId}/unsuspend`)
      .set(...auth(admin.accessToken))
    expect(res.status).toBe(200)
    expect(res.body.after).toMatchObject({ status: 'ACTIVE' })

    const row = await prisma.user.findUnique({ where: { id: target.userId } })
    expect(row?.status).toBe('ACTIVE')
  })

  it('POST force-logout revokes the target sessions', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const target = await registerAndLogin(app)

    const res = await supertest(app.getHttpServer())
      .post(`/api/v1/admin/users/${target.userId}/force-logout`)
      .set(...auth(admin.accessToken))
    expect(res.status).toBe(200)
    expect(res.body.after).toMatchObject({ sessionsRevoked: true })

    const me = await supertest(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set(...auth(target.accessToken))
    expect(me.status).toBe(401)
  })

  it('POST suspend on an unknown user returns 404', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/admin/users/usr_missing/suspend')
      .set(...auth(admin.accessToken))
      .send({ reason: 'no such user' })
    expect(res.status).toBe(404)
    expect(res.body.error.code).toBe('NOT_FOUND')
  })

  // ─── Search / filter variants ───────────────────────────────────────────────

  it('list supports q (email search) and status filters', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const target = await registerAndLogin(app, uniqueEmail('searchable'))

    // Search by a fragment of the unique email.
    const fragment = target.email.split('@')[0] ?? target.email
    const byEmail = await supertest(app.getHttpServer())
      .get(`/api/v1/admin/users?q=${encodeURIComponent(fragment)}`)
      .set(...auth(admin.accessToken))
    expect(byEmail.status).toBe(200)
    expect(byEmail.body.data.some((u: { id: string }) => u.id === target.userId)).toBe(true)

    // Filter by status — every returned row must match.
    const byStatus = await supertest(app.getHttpServer())
      .get('/api/v1/admin/users?status=ACTIVE&limit=50')
      .set(...auth(admin.accessToken))
    expect(byStatus.status).toBe(200)
    expect(
      byStatus.body.data.every((u: { status: string }) => u.status === 'ACTIVE'),
    ).toBe(true)
  })

  it('list rejects an out-of-range limit', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const res = await supertest(app.getHttpServer())
      .get('/api/v1/admin/users?limit=500')
      .set(...auth(admin.accessToken))
    expect(res.status).toBe(400)
  })

  // ─── Bulk inline edge cases ─────────────────────────────────────────────────

  it('inline bulk reports per-id results, including failures for unknown ids', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const good = await registerAndLogin(app)
    const missingId = 'usr_missing_bulk'

    const res = await supertest(app.getHttpServer())
      .post('/api/v1/admin/users/bulk')
      .set(...auth(admin.accessToken))
      .send({ ids: [good.userId, missingId], action: 'suspend', reason: 'mixed bulk' })
    expect(res.status).toBe(200)
    expect(res.body.mode).toBe('inline')
    expect(res.body.count).toBe(2)

    const results: Array<{ id: string; ok: boolean }> = res.body.results
    expect(results.find((r) => r.id === good.userId)?.ok).toBe(true)
    expect(results.find((r) => r.id === missingId)?.ok).toBe(false)

    const row = await prisma.user.findUnique({ where: { id: good.userId } })
    expect(row?.status).toBe('SUSPENDED')
  })

  it('inline bulk unsuspend re-activates suspended users', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const target = await registerAndLogin(app)
    await prisma.user.update({
      where: { id: target.userId },
      data: { status: 'SUSPENDED' },
    })

    const res = await supertest(app.getHttpServer())
      .post('/api/v1/admin/users/bulk')
      .set(...auth(admin.accessToken))
      .send({ ids: [target.userId], action: 'unsuspend', reason: 'bulk unsuspend' })
    expect(res.status).toBe(200)
    expect(res.body.mode).toBe('inline')

    const row = await prisma.user.findUnique({ where: { id: target.userId } })
    expect(row?.status).toBe('ACTIVE')
  })

  // ─── Notes ──────────────────────────────────────────────────────────────────

  it('notes: create, list (pinned first), update and delete', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const target = await registerAndLogin(app)
    const base = `/api/v1/admin/users/${target.userId}/notes`

    // Create a plain note then a pinned note.
    const first = await supertest(app.getHttpServer())
      .post(base)
      .set(...auth(admin.accessToken))
      .send({ body: 'First contact with support' })
    expect(first.status).toBe(200)
    expect(first.body.userId).toBe(target.userId)
    expect(first.body.isPinned).toBe(false)
    expect(first.body.authorId).toBe(admin.userId)

    const pinned = await supertest(app.getHttpServer())
      .post(base)
      .set(...auth(admin.accessToken))
      .send({ body: 'Escalated — pin me', isPinned: true })
    expect(pinned.status).toBe(200)
    expect(pinned.body.isPinned).toBe(true)

    // List: pinned notes sort first.
    const list = await supertest(app.getHttpServer())
      .get(base)
      .set(...auth(admin.accessToken))
    expect(list.status).toBe(200)
    expect(list.body.length).toBe(2)
    expect(list.body[0].id).toBe(pinned.body.id)

    // Update the first note's body and pin it.
    const updated = await supertest(app.getHttpServer())
      .patch(`${base}/${first.body.id}`)
      .set(...auth(admin.accessToken))
      .send({ body: 'Updated body', isPinned: true })
    expect(updated.status).toBe(200)
    expect(updated.body.body).toBe('Updated body')
    expect(updated.body.isPinned).toBe(true)

    // Delete it.
    const del = await supertest(app.getHttpServer())
      .delete(`${base}/${first.body.id}`)
      .set(...auth(admin.accessToken))
    expect(del.status).toBe(200)
    expect(del.body).toEqual({ deleted: true })

    const after = await supertest(app.getHttpServer())
      .get(base)
      .set(...auth(admin.accessToken))
    expect(after.body.length).toBe(1)
  })

  it('notes: empty body fails validation; wrong user id is 404', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const userA = await registerAndLogin(app)
    const userB = await registerAndLogin(app)

    const bad = await supertest(app.getHttpServer())
      .post(`/api/v1/admin/users/${userA.userId}/notes`)
      .set(...auth(admin.accessToken))
      .send({ body: '   ' })
    expect(bad.status).toBe(400)

    // Create a note on A, then try to update it scoped under B.
    const note = await supertest(app.getHttpServer())
      .post(`/api/v1/admin/users/${userA.userId}/notes`)
      .set(...auth(admin.accessToken))
      .send({ body: 'belongs to A' })
    expect(note.status).toBe(200)

    const crossUser = await supertest(app.getHttpServer())
      .patch(`/api/v1/admin/users/${userB.userId}/notes/${note.body.id}`)
      .set(...auth(admin.accessToken))
      .send({ body: 'wrong owner' })
    expect(crossUser.status).toBe(404)
    expect(crossUser.body.error.code).toBe('NOT_FOUND')
  })

  // ─── Saved views ──────────────────────────────────────────────────────────

  it('saved views: create, list, filter by kind, update and delete', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const base = '/api/v1/admin/saved-views'

    const created = await supertest(app.getHttpServer())
      .post(base)
      .set(...auth(admin.accessToken))
      .send({ kind: 'users', name: 'Suspended teachers', filterJson: { status: 'SUSPENDED' } })
    expect(created.status).toBe(200)
    expect(created.body.ownerId).toBe(admin.userId)
    expect(created.body.kind).toBe('users')
    expect(created.body.isShared).toBe(false)
    expect(created.body.filterJson).toEqual({ status: 'SUSPENDED' })

    // A view of another kind should be excluded by the kind filter.
    await supertest(app.getHttpServer())
      .post(base)
      .set(...auth(admin.accessToken))
      .send({ kind: 'content', name: 'Flagged content', filterJson: { flagged: true } })

    const filtered = await supertest(app.getHttpServer())
      .get(`${base}?kind=users`)
      .set(...auth(admin.accessToken))
    expect(filtered.status).toBe(200)
    expect(filtered.body.every((v: { kind: string }) => v.kind === 'users')).toBe(true)
    expect(filtered.body.some((v: { id: string }) => v.id === created.body.id)).toBe(true)

    const updated = await supertest(app.getHttpServer())
      .patch(`${base}/${created.body.id}`)
      .set(...auth(admin.accessToken))
      .send({ name: 'Renamed view', isShared: true })
    expect(updated.status).toBe(200)
    expect(updated.body.name).toBe('Renamed view')
    expect(updated.body.isShared).toBe(true)

    const del = await supertest(app.getHttpServer())
      .delete(`${base}/${created.body.id}`)
      .set(...auth(admin.accessToken))
    expect(del.status).toBe(204)
  })

  it('saved views: a non-owner non-SUPERADMIN cannot modify another admin’s view', async () => {
    const owner = await createAdmin(app, 'SUPPORT')
    // Owner needs users:read to create; SUPPORT carries it via seeded role perms.
    const base = '/api/v1/admin/saved-views'

    const created = await supertest(app.getHttpServer())
      .post(base)
      .set(...auth(owner.accessToken))
      .send({ kind: 'users', name: 'Owner only', filterJson: {} })
    expect(created.status).toBe(200)

    const otherSupport = await createAdmin(app, 'SUPPORT')
    const forbidden = await supertest(app.getHttpServer())
      .patch(`${base}/${created.body.id}`)
      .set(...auth(otherSupport.accessToken))
      .send({ name: 'hijacked' })
    expect(forbidden.status).toBe(403)
    expect(forbidden.body.error.code).toBe('FORBIDDEN')

    // A SUPERADMIN, however, may modify any view.
    const admin = await createAdmin(app, 'SUPERADMIN')
    const ok = await supertest(app.getHttpServer())
      .patch(`${base}/${created.body.id}`)
      .set(...auth(admin.accessToken))
      .send({ name: 'admin override' })
    expect(ok.status).toBe(200)
    expect(ok.body.name).toBe('admin override')
  })

  it('saved views: updating an unknown view is 404', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const res = await supertest(app.getHttpServer())
      .patch('/api/v1/admin/saved-views/view_missing')
      .set(...auth(admin.accessToken))
      .send({ name: 'nope' })
    expect(res.status).toBe(404)
    expect(res.body.error.code).toBe('NOT_FOUND')
  })
})
