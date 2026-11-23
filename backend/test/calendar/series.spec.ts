import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { resetDb } from '../helpers/test-db.js'
import { registerAndLogin, uniqueEmail } from '../helpers/auth.helpers.js'
import { authHeader } from '../helpers/auth.js'

describe('Calendar — series and links (e2e)', () => {
  let app: NestFastifyApplication

  beforeAll(async () => {
    app = await createTestApp()
  })

  beforeEach(async () => {
    await resetDb(app)
  })

  afterAll(async () => {
    await app.close()
  })

  async function createClassroom(token: string, name = '9-A') {
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/classrooms')
      .set(...authHeader(token))
      .send({ name, subject: 'Algebra' })
    expect(res.status).toBe(201)
    return res.body as { id: string }
  }

  async function createManualLesson(token: string, title = 'Quadratics', classroomId?: string) {
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/lessons')
      .set(...authHeader(token))
      .send({
        title,
        subject: 'Algebra',
        language: 'en',
        objectives: [],
        materials: [],
        activities: [],
        tags: [],
        ...(classroomId ? { classroomId } : {}),
      })
    expect(res.status).toBe(201)
    return res.body as { id: string; title: string; reviewedAt: string | null }
  }

  it('creates a 30-event timetable series linked to a classroom', async () => {
    const owner = await registerAndLogin(app)
    const classroom = await createClassroom(owner.accessToken)

    const startDay = new Date('2026-09-01T09:00:00.000Z').getTime()
    const weekMs = 7 * 24 * 60 * 60 * 1000
    const occurrences = Array.from({ length: 30 }, (_, idx) => {
      const s = new Date(startDay + idx * weekMs)
      const e = new Date(s.getTime() + 45 * 60 * 1000)
      return { startsAt: s.toISOString(), endsAt: e.toISOString() }
    })

    const created = await supertest(app.getHttpServer())
      .post('/api/v1/calendar/series')
      .set(...authHeader(owner.accessToken))
      .send({
        title: '9-A Algebra',
        type: 'LESSON',
        classroomId: classroom.id,
        location: 'Room 12',
        occurrences,
      })

    expect(created.status).toBe(201)
    expect(created.body.seriesId).toEqual(expect.any(String))
    expect(created.body.count).toBe(30)

    const listed = await supertest(app.getHttpServer())
      .get('/api/v1/calendar/events')
      .query({
        from: '2026-08-31T00:00:00.000Z',
        to: '2027-06-01T00:00:00.000Z',
        limit: 100,
      })
      .set(...authHeader(owner.accessToken))

    expect(listed.status).toBe(200)
    const items = listed.body.items as Array<{
      seriesId: string | null
      classroomId: string | null
      lessonPlanId: string | null
      lessonPlan: unknown
      type: string
    }>
    expect(items).toHaveLength(30)
    for (const item of items) {
      expect(item.seriesId).toBe(created.body.seriesId)
      expect(item.classroomId).toBe(classroom.id)
      expect(item.lessonPlanId).toBeNull()
      expect(item.lessonPlan).toBeNull()
      expect(item.type).toBe('LESSON')
    }
  })

  it("rejects creating a series for another teacher's classroom with 404", async () => {
    const owner = await registerAndLogin(app)
    const intruder = await registerAndLogin(app, uniqueEmail('intruder'))
    const ownerClass = await createClassroom(owner.accessToken)

    const res = await supertest(app.getHttpServer())
      .post('/api/v1/calendar/series')
      .set(...authHeader(intruder.accessToken))
      .send({
        title: 'Hijacked timetable',
        classroomId: ownerClass.id,
        occurrences: [
          { startsAt: '2026-09-01T09:00:00.000Z', endsAt: '2026-09-01T09:45:00.000Z' },
        ],
      })

    expect(res.status).toBe(404)
  })

  it('patches and deletes series events from a date onward and preserves earlier events', async () => {
    const owner = await registerAndLogin(app)
    const intruder = await registerAndLogin(app, uniqueEmail('intruder'))
    const classroom = await createClassroom(owner.accessToken)

    const occurrences = [
      { startsAt: '2026-06-01T09:00:00.000Z', endsAt: '2026-06-01T09:45:00.000Z' },
      { startsAt: '2026-06-08T09:00:00.000Z', endsAt: '2026-06-08T09:45:00.000Z' },
      { startsAt: '2026-06-15T09:00:00.000Z', endsAt: '2026-06-15T09:45:00.000Z' },
      { startsAt: '2026-06-22T09:00:00.000Z', endsAt: '2026-06-22T09:45:00.000Z' },
    ]

    const created = await supertest(app.getHttpServer())
      .post('/api/v1/calendar/series')
      .set(...authHeader(owner.accessToken))
      .send({ title: 'Original title', location: 'Room 1', classroomId: classroom.id, occurrences })
    expect(created.status).toBe(201)
    const { seriesId } = created.body as { seriesId: string }

    // Intruder cannot mutate the owner's series.
    const intruderPatch = await supertest(app.getHttpServer())
      .patch(`/api/v1/calendar/series/${seriesId}`)
      .set(...authHeader(intruder.accessToken))
      .send({ title: 'Hijack' })
    expect(intruderPatch.status).toBe(200)
    expect(intruderPatch.body.count).toBe(0)

    // Patch from 2026-06-15 onward affects only the last 2 events.
    const patchFrom = await supertest(app.getHttpServer())
      .patch(`/api/v1/calendar/series/${seriesId}`)
      .query({ from: '2026-06-15T00:00:00.000Z' })
      .set(...authHeader(owner.accessToken))
      .send({ title: 'Updated later', location: 'Room 2' })
    expect(patchFrom.status).toBe(200)
    expect(patchFrom.body.count).toBe(2)

    const afterPatch = await supertest(app.getHttpServer())
      .get('/api/v1/calendar/events')
      .query({ from: '2026-06-01T00:00:00.000Z', to: '2026-06-30T00:00:00.000Z' })
      .set(...authHeader(owner.accessToken))
    expect(afterPatch.status).toBe(200)
    expect((afterPatch.body.items as Array<{ title: string }>).map((i) => i.title)).toEqual([
      'Original title',
      'Original title',
      'Updated later',
      'Updated later',
    ])

    // Delete from 2026-06-15 onward leaves only the first 2 events.
    const deleteFrom = await supertest(app.getHttpServer())
      .delete(`/api/v1/calendar/series/${seriesId}`)
      .query({ from: '2026-06-15T00:00:00.000Z' })
      .set(...authHeader(owner.accessToken))
    expect(deleteFrom.status).toBe(204)

    const afterPartialDelete = await supertest(app.getHttpServer())
      .get('/api/v1/calendar/events')
      .query({ from: '2026-06-01T00:00:00.000Z', to: '2026-06-30T00:00:00.000Z' })
      .set(...authHeader(owner.accessToken))
    expect(afterPartialDelete.body.items).toHaveLength(2)

    // Delete remaining series events without `from`.
    const deleteAll = await supertest(app.getHttpServer())
      .delete(`/api/v1/calendar/series/${seriesId}`)
      .set(...authHeader(owner.accessToken))
    expect(deleteAll.status).toBe(204)

    const afterDeleteAll = await supertest(app.getHttpServer())
      .get('/api/v1/calendar/events')
      .query({ from: '2026-06-01T00:00:00.000Z', to: '2026-06-30T00:00:00.000Z' })
      .set(...authHeader(owner.accessToken))
    expect(afterDeleteAll.body.items).toHaveLength(0)
  })

  it('links single events to classes and lessons, preserves seriesId on move, and enforces ownership', async () => {
    const owner = await registerAndLogin(app)
    const intruder = await registerAndLogin(app, uniqueEmail('intruder'))

    const ownerClass = await createClassroom(owner.accessToken, '8-B')
    const ownerLesson = await createManualLesson(owner.accessToken, 'Linear equations', ownerClass.id)
    const intruderClass = await createClassroom(intruder.accessToken, '7-C')
    const intruderLesson = await createManualLesson(intruder.accessToken, 'Other lesson')

    // Reject unowned classroom or lesson plan with 404.
    const badClass = await supertest(app.getHttpServer())
      .post('/api/v1/calendar/events')
      .set(...authHeader(owner.accessToken))
      .send({
        title: 'Lesson',
        type: 'LESSON',
        startsAt: '2026-06-01T09:00:00.000Z',
        endsAt: '2026-06-01T10:00:00.000Z',
        classroomId: intruderClass.id,
      })
    expect(badClass.status).toBe(404)

    const badLesson = await supertest(app.getHttpServer())
      .post('/api/v1/calendar/events')
      .set(...authHeader(owner.accessToken))
      .send({
        title: 'Lesson',
        type: 'LESSON',
        startsAt: '2026-06-01T09:00:00.000Z',
        endsAt: '2026-06-01T10:00:00.000Z',
        lessonPlanId: intruderLesson.id,
      })
    expect(badLesson.status).toBe(404)

    // Create a series, then move and link a single occurrence.
    const series = await supertest(app.getHttpServer())
      .post('/api/v1/calendar/series')
      .set(...authHeader(owner.accessToken))
      .send({
        title: '8-B Algebra',
        classroomId: ownerClass.id,
        occurrences: [
          { startsAt: '2026-06-02T09:00:00.000Z', endsAt: '2026-06-02T09:45:00.000Z' },
        ],
      })
    expect(series.status).toBe(201)

    const listed = await supertest(app.getHttpServer())
      .get('/api/v1/calendar/events')
      .query({ from: '2026-06-01T00:00:00.000Z', to: '2026-06-03T00:00:00.000Z' })
      .set(...authHeader(owner.accessToken))
    const eventId = (listed.body.items as Array<{ id: string }>)[0]!.id

    const patched = await supertest(app.getHttpServer())
      .patch(`/api/v1/calendar/events/${eventId}`)
      .set(...authHeader(owner.accessToken))
      .send({
        startsAt: '2026-06-02T10:00:00.000Z',
        endsAt: '2026-06-02T10:45:00.000Z',
        lessonPlanId: ownerLesson.id,
      })
    expect(patched.status).toBe(200)
    expect(patched.body.seriesId).toBe(series.body.seriesId)
    expect(patched.body.classroomId).toBe(ownerClass.id)
    expect(patched.body.lessonPlanId).toBe(ownerLesson.id)
    expect(patched.body.lessonPlan).toEqual({
      id: ownerLesson.id,
      title: 'Linear equations',
      reviewedAt: expect.any(String),
    })
  })
})
