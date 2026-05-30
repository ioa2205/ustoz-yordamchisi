import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { resetDb } from '../helpers/test-db.js'
import { registerAndLogin, authHeader } from '../helpers/auth.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

/**
 * Calendar module e2e — 4 routes:
 *   GET    /api/v1/calendar/events          (list with from/to overlap range)
 *   POST   /api/v1/calendar/events          (create)
 *   PATCH  /api/v1/calendar/events/:id      (update; GOOGLE events are read-only)
 *   DELETE /api/v1/calendar/events/:id      (delete)
 *
 * There is no category endpoint surface: a `categoryId` may be attached on
 * create/update, but categories themselves are not created/listed via HTTP, so
 * we fabricate one with prisma to exercise the linkage + the missing-category
 * 404 path.
 *
 * Recurrence is NOT implemented (the schema/service model a single event row
 * with concrete startsAt/endsAt). These tests assert the current single-event
 * behaviour; recurring/RRULE expansion is deferred to v2.
 */
describe('Calendar (e2e)', () => {
  let app: NestFastifyApplication
  let prisma: PrismaService

  beforeAll(async () => {
    app = await createTestApp()
    prisma = app.get(PrismaService)
  })

  beforeEach(async () => {
    await resetDb(app)
  })

  afterAll(async () => {
    await app.close()
  })

  const BASE = '/api/v1/calendar/events'

  const sampleBody = {
    title: 'Algebra lesson',
    description: 'Quadratics',
    location: 'Room 5',
    type: 'LESSON' as const,
    startsAt: '2026-06-01T09:00:00.000Z',
    endsAt: '2026-06-01T10:00:00.000Z',
    allDay: false,
  }

  it('creates an event and returns it normalised', async () => {
    const owner = await registerAndLogin(app)

    const create = await supertest(app.getHttpServer())
      .post(BASE)
      .set(...authHeader(owner.accessToken))
      .send(sampleBody)
    expect(create.status).toBe(201)
    expect(create.body.id).toBeTruthy()
    expect(create.body.title).toBe('Algebra lesson')
    expect(create.body.type).toBe('LESSON')
    expect(create.body.allDay).toBe(false)
    expect(create.body.categoryId).toBeNull()
    expect(create.body.classroomId).toBeNull()
    // Dates are serialised back as ISO UTC strings.
    expect(create.body.startsAt).toBe('2026-06-01T09:00:00.000Z')
    expect(create.body.endsAt).toBe('2026-06-01T10:00:00.000Z')
  })

  it('rejects create when startsAt is after endsAt', async () => {
    const owner = await registerAndLogin(app)

    const res = await supertest(app.getHttpServer())
      .post(BASE)
      .set(...authHeader(owner.accessToken))
      .send({
        ...sampleBody,
        startsAt: '2026-06-01T11:00:00.000Z',
        endsAt: '2026-06-01T10:00:00.000Z',
      })
    expect(res.status).toBe(400)
  })

  it('lists events overlapping the from/to range and excludes those outside it', async () => {
    const owner = await registerAndLogin(app)

    const inside = await supertest(app.getHttpServer())
      .post(BASE)
      .set(...authHeader(owner.accessToken))
      .send({
        ...sampleBody,
        title: 'Inside window',
        startsAt: '2026-06-10T09:00:00.000Z',
        endsAt: '2026-06-10T10:00:00.000Z',
      })
    expect(inside.status).toBe(201)

    const outside = await supertest(app.getHttpServer())
      .post(BASE)
      .set(...authHeader(owner.accessToken))
      .send({
        ...sampleBody,
        title: 'Outside window',
        startsAt: '2026-07-01T09:00:00.000Z',
        endsAt: '2026-07-01T10:00:00.000Z',
      })
    expect(outside.status).toBe(201)

    const list = await supertest(app.getHttpServer())
      .get(BASE)
      .query({ from: '2026-06-01T00:00:00.000Z', to: '2026-06-30T23:59:59.000Z' })
      .set(...authHeader(owner.accessToken))
    expect(list.status).toBe(200)
    const titles = (list.body.items as { title: string }[]).map((i) => i.title)
    expect(titles).toContain('Inside window')
    expect(titles).not.toContain('Outside window')
  })

  it('filters list by event type', async () => {
    const owner = await registerAndLogin(app)

    await supertest(app.getHttpServer())
      .post(BASE)
      .set(...authHeader(owner.accessToken))
      .send({ ...sampleBody, title: 'A lesson', type: 'LESSON' })
    await supertest(app.getHttpServer())
      .post(BASE)
      .set(...authHeader(owner.accessToken))
      .send({ ...sampleBody, title: 'A meeting', type: 'MEETING' })

    const list = await supertest(app.getHttpServer())
      .get(BASE)
      .query({
        from: '2026-06-01T00:00:00.000Z',
        to: '2026-06-02T00:00:00.000Z',
        type: 'MEETING',
      })
      .set(...authHeader(owner.accessToken))
    expect(list.status).toBe(200)
    const types = (list.body.items as { type: string }[]).map((i) => i.type)
    expect(types).toEqual(['MEETING'])
  })

  it('rejects a list whose from is after to', async () => {
    const owner = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .get(BASE)
      .query({ from: '2026-06-10T00:00:00.000Z', to: '2026-06-01T00:00:00.000Z' })
      .set(...authHeader(owner.accessToken))
    expect(res.status).toBe(400)
  })

  it('updates an event', async () => {
    const owner = await registerAndLogin(app)
    const create = await supertest(app.getHttpServer())
      .post(BASE)
      .set(...authHeader(owner.accessToken))
      .send(sampleBody)
    expect(create.status).toBe(201)
    const id: string = create.body.id

    const patch = await supertest(app.getHttpServer())
      .patch(`${BASE}/${id}`)
      .set(...authHeader(owner.accessToken))
      .send({ title: 'Renamed lesson', location: 'Room 7' })
    expect(patch.status).toBe(200)
    expect(patch.body.id).toBe(id)
    expect(patch.body.title).toBe('Renamed lesson')
    expect(patch.body.location).toBe('Room 7')
    // Unchanged fields are preserved.
    expect(patch.body.startsAt).toBe('2026-06-01T09:00:00.000Z')
    expect(patch.body.type).toBe('LESSON')
  })

  it('deletes an event (204) and it disappears from listing', async () => {
    const owner = await registerAndLogin(app)
    const create = await supertest(app.getHttpServer())
      .post(BASE)
      .set(...authHeader(owner.accessToken))
      .send(sampleBody)
    const id: string = create.body.id

    const del = await supertest(app.getHttpServer())
      .delete(`${BASE}/${id}`)
      .set(...authHeader(owner.accessToken))
    expect(del.status).toBe(204)

    const list = await supertest(app.getHttpServer())
      .get(BASE)
      .query({ from: '2026-06-01T00:00:00.000Z', to: '2026-06-02T00:00:00.000Z' })
      .set(...authHeader(owner.accessToken))
    expect(list.status).toBe(200)
    const ids = (list.body.items as { id: string }[]).map((i) => i.id)
    expect(ids).not.toContain(id)

    // Re-deleting a now-missing event -> 404.
    const delAgain = await supertest(app.getHttpServer())
      .delete(`${BASE}/${id}`)
      .set(...authHeader(owner.accessToken))
    expect(delAgain.status).toBe(404)
  })

  it('normalises an offset datetime to UTC and round-trips across a differently-offset range', async () => {
    const owner = await registerAndLogin(app)

    // 2026-06-01T09:00:00+05:00  ==  2026-06-01T04:00:00Z
    // 2026-06-01T10:00:00+05:00  ==  2026-06-01T05:00:00Z
    const create = await supertest(app.getHttpServer())
      .post(BASE)
      .set(...authHeader(owner.accessToken))
      .send({
        ...sampleBody,
        title: 'TZ event',
        startsAt: '2026-06-01T09:00:00+05:00',
        endsAt: '2026-06-01T10:00:00+05:00',
      })
    expect(create.status).toBe(201)
    // Stored/serialised as UTC, not the original +05:00 wall time.
    expect(create.body.startsAt).toBe('2026-06-01T04:00:00.000Z')
    expect(create.body.endsAt).toBe('2026-06-01T05:00:00.000Z')

    // Underlying DB row is genuinely UTC (Date instance).
    const row = await prisma.calendarEvent.findUniqueOrThrow({
      where: { id: create.body.id },
    })
    expect(row.startsAt.toISOString()).toBe('2026-06-01T04:00:00.000Z')

    // Query with a window expressed in a *different* offset (-03:00). The event
    // (04:00Z–05:00Z) must surface because the window covers it.
    //   from 2026-06-01T00:00:00-03:00 == 2026-06-01T03:00:00Z
    //   to   2026-06-01T03:00:00-03:00 == 2026-06-01T06:00:00Z
    const list = await supertest(app.getHttpServer())
      .get(BASE)
      .query({ from: '2026-06-01T00:00:00-03:00', to: '2026-06-01T03:00:00-03:00' })
      .set(...authHeader(owner.accessToken))
    expect(list.status).toBe(200)
    const titles = (list.body.items as { title: string }[]).map((i) => i.title)
    expect(titles).toContain('TZ event')

    // A window entirely before the event (UTC) must NOT include it.
    //   to 2026-06-01T01:00:00-03:00 == 2026-06-01T04:00:00Z (== event start; gt-from / lt-to => excluded)
    const before = await supertest(app.getHttpServer())
      .get(BASE)
      .query({ from: '2026-05-01T00:00:00-03:00', to: '2026-06-01T01:00:00-03:00' })
      .set(...authHeader(owner.accessToken))
    expect(before.status).toBe(200)
    const beforeTitles = (before.body.items as { title: string }[]).map((i) => i.title)
    expect(beforeTitles).not.toContain('TZ event')
  })

  it('links an existing category and 404s on an unknown one', async () => {
    const owner = await registerAndLogin(app)
    // No category HTTP endpoint exists, so create the fixture directly.
    const category = await prisma.calendarCategory.create({
      data: { ownerId: owner.userId, name: 'Exams', color: '#ff0000' },
    })

    const ok = await supertest(app.getHttpServer())
      .post(BASE)
      .set(...authHeader(owner.accessToken))
      .send({ ...sampleBody, categoryId: category.id })
    expect(ok.status).toBe(201)
    expect(ok.body.categoryId).toBe(category.id)

    const bad = await supertest(app.getHttpServer())
      .post(BASE)
      .set(...authHeader(owner.accessToken))
      .send({ ...sampleBody, categoryId: 'does-not-exist' })
    expect(bad.status).toBe(404)
  })

  it('rejects edits to GOOGLE-sourced events with 409', async () => {
    const owner = await registerAndLogin(app)
    // GOOGLE is excluded from the create/update schema, so the only way an event
    // gets this type is via the sync worker. Fabricate one with prisma.
    const google = await prisma.calendarEvent.create({
      data: {
        ownerId: owner.userId,
        title: 'Synced from Google',
        type: 'GOOGLE',
        startsAt: new Date('2026-06-01T09:00:00.000Z'),
        endsAt: new Date('2026-06-01T10:00:00.000Z'),
        allDay: false,
        googleEventId: 'g-123',
      },
    })

    const patch = await supertest(app.getHttpServer())
      .patch(`${BASE}/${google.id}`)
      .set(...authHeader(owner.accessToken))
      .send({ title: 'Hijack the mirror' })
    expect(patch.status).toBe(409)

    // The row is untouched.
    const after = await prisma.calendarEvent.findUniqueOrThrow({ where: { id: google.id } })
    expect(after.title).toBe('Synced from Google')
  })

  it("does not leak or allow mutation of another user's events", async () => {
    const owner = await registerAndLogin(app)
    const intruder = await registerAndLogin(app, `intruder+${Date.now()}@test.local`)

    const create = await supertest(app.getHttpServer())
      .post(BASE)
      .set(...authHeader(owner.accessToken))
      .send(sampleBody)
    const id: string = create.body.id

    // Intruder's list (same window) must not contain the owner's event.
    const intruderList = await supertest(app.getHttpServer())
      .get(BASE)
      .query({ from: '2026-06-01T00:00:00.000Z', to: '2026-06-02T00:00:00.000Z' })
      .set(...authHeader(intruder.accessToken))
    expect(intruderList.status).toBe(200)
    const ids = (intruderList.body.items as { id: string }[]).map((i) => i.id)
    expect(ids).not.toContain(id)

    // Intruder cannot update or delete it -> 404 (ownership scoped).
    const intruderPatch = await supertest(app.getHttpServer())
      .patch(`${BASE}/${id}`)
      .set(...authHeader(intruder.accessToken))
      .send({ title: 'Hijack' })
    expect(intruderPatch.status).toBe(404)

    const intruderDelete = await supertest(app.getHttpServer())
      .delete(`${BASE}/${id}`)
      .set(...authHeader(intruder.accessToken))
    expect(intruderDelete.status).toBe(404)
  })

  it('requires authentication', async () => {
    const res = await supertest(app.getHttpServer())
      .get(BASE)
      .query({ from: '2026-06-01T00:00:00.000Z', to: '2026-06-02T00:00:00.000Z' })
    expect(res.status).toBe(401)
  })
})
