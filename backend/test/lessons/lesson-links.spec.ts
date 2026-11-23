import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { resetDb } from '../helpers/test-db.js'
import { registerAndLogin, uniqueEmail } from '../helpers/auth.helpers.js'
import { authHeader } from '../helpers/auth.js'
import { AiGatewayClient } from '../../src/modules/ai-gateway/ai-gateway.client.js'
import { StubAiGatewayClient, VALID_PLAN_RESPONSE } from '../jobs/stub-ai-gateway-client.js'

describe('Lessons — classroom links, reviewedAt, and event attachment (e2e)', () => {
  let app: NestFastifyApplication
  let stub: StubAiGatewayClient

  beforeAll(async () => {
    process.env.WORKER_MODE = 'both'
    stub = new StubAiGatewayClient()
    app = await createTestApp({
      configure: (b) => b.overrideProvider(AiGatewayClient).useValue(stub),
    })
  })

  beforeEach(async () => {
    await resetDb(app)
    stub.reset()
  })

  afterAll(async () => {
    await app.close()
  })

  async function createClassroom(token: string, name = '9-A') {
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/classrooms')
      .set(...authHeader(token))
      .send({ name, subject: 'Math' })
    expect(res.status).toBe(201)
    return res.body as { id: string }
  }

  async function createEvent(token: string, classroomId?: string) {
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/calendar/events')
      .set(...authHeader(token))
      .send({
        title: '9-A Math',
        type: 'LESSON',
        startsAt: '2026-06-10T09:00:00.000Z',
        endsAt: '2026-06-10T09:45:00.000Z',
        ...(classroomId ? { classroomId } : {}),
      })
    expect(res.status).toBe(201)
    return res.body as { id: string }
  }

  it('filters GET /lessons by classroomId, marks manual and duplicated lessons reviewed', async () => {
    const owner = await registerAndLogin(app)
    const intruder = await registerAndLogin(app, uniqueEmail('intruder'))
    const classA = await createClassroom(owner.accessToken, '9-A')
    const classB = await createClassroom(owner.accessToken, '9-B')
    const intruderClass = await createClassroom(intruder.accessToken, '8-A')

    const badCreate = await supertest(app.getHttpServer())
      .post('/api/v1/lessons')
      .set(...authHeader(owner.accessToken))
      .send({
        title: 'Unauthorized class',
        subject: 'Math',
        language: 'en',
        classroomId: intruderClass.id,
      })
    expect(badCreate.status).toBe(404)

    const lessonA = await supertest(app.getHttpServer())
      .post('/api/v1/lessons')
      .set(...authHeader(owner.accessToken))
      .send({ title: 'Lesson A', subject: 'Math', language: 'en', classroomId: classA.id })
    expect(lessonA.status).toBe(201)
    expect(lessonA.body.classroomId).toBe(classA.id)
    expect(lessonA.body.reviewedAt).toEqual(expect.any(String))

    const lessonB = await supertest(app.getHttpServer())
      .post('/api/v1/lessons')
      .set(...authHeader(owner.accessToken))
      .send({ title: 'Lesson B', subject: 'Math', language: 'en', classroomId: classB.id })
    expect(lessonB.status).toBe(201)

    const lessonUnlinked = await supertest(app.getHttpServer())
      .post('/api/v1/lessons')
      .set(...authHeader(owner.accessToken))
      .send({ title: 'General lesson', subject: 'Math', language: 'en' })
    expect(lessonUnlinked.status).toBe(201)
    expect(lessonUnlinked.body.classroomId).toBeNull()

    const dup = await supertest(app.getHttpServer())
      .post(`/api/v1/lessons/${lessonA.body.id}/duplicate`)
      .set(...authHeader(owner.accessToken))
    expect(dup.status).toBe(201)
    expect(dup.body.classroomId).toBe(classA.id)
    expect(dup.body.reviewedAt).toEqual(expect.any(String))

    const filteredA = await supertest(app.getHttpServer())
      .get('/api/v1/lessons')
      .query({ classroomId: classA.id })
      .set(...authHeader(owner.accessToken))
    expect(filteredA.status).toBe(200)
    const idsA = (filteredA.body.items as Array<{ id: string }>).map((i) => i.id)
    expect(idsA).toEqual([dup.body.id, lessonA.body.id])

    const filteredB = await supertest(app.getHttpServer())
      .get('/api/v1/lessons')
      .query({ classroomId: classB.id })
      .set(...authHeader(owner.accessToken))
    expect(filteredB.status).toBe(200)
    expect((filteredB.body.items as Array<{ id: string }>).map((i) => i.id)).toEqual([
      lessonB.body.id,
    ])
  })

  it('rejects unowned links before enqueueing and links generated drafts + sets reviewedAt on update', async () => {
    const owner = await registerAndLogin(app)
    const intruder = await registerAndLogin(app, uniqueEmail('intruder'))

    const ownerClass = await createClassroom(owner.accessToken, '9-A')
    const ownerEvent = await createEvent(owner.accessToken, ownerClass.id)
    const intruderClass = await createClassroom(intruder.accessToken, '8-A')
    const intruderEvent = await createEvent(intruder.accessToken, intruderClass.id)

    const badClassGen = await supertest(app.getHttpServer())
      .post('/api/v1/lessons/generate')
      .set(...authHeader(owner.accessToken))
      .send({
        language: 'en',
        input: { subject: 'Math', gradeLevel: '9', topic: 'Quadratics', durationMinutes: 45 },
        classroomId: intruderClass.id,
      })
    expect(badClassGen.status).toBe(404)

    const badEventGen = await supertest(app.getHttpServer())
      .post('/api/v1/lessons/generate')
      .set(...authHeader(owner.accessToken))
      .send({
        language: 'en',
        input: { subject: 'Math', gradeLevel: '9', topic: 'Quadratics', durationMinutes: 45 },
        calendarEventId: intruderEvent.id,
      })
    expect(badEventGen.status).toBe(404)
    expect(stub.stub.calls).toHaveLength(0)

    // Generate draft 1 linked to class + calendar event.
    stub.enqueue({ kind: 'success', body: VALID_PLAN_RESPONSE })
    const enq1 = await supertest(app.getHttpServer())
      .post('/api/v1/lessons/generate')
      .set(...authHeader(owner.accessToken))
      .send({
        language: 'en',
        input: { subject: 'Math', gradeLevel: '5', topic: 'Fractions', durationMinutes: 45 },
        classroomId: ownerClass.id,
        calendarEventId: ownerEvent.id,
      })
    expect(enq1.status).toBe(202)
    const job1 = await poll(app, owner.accessToken, enq1.body.jobId as string)
    expect(job1.status).toBe('completed')
    const lessonId1 = (job1.result as { lessonPlanId: string }).lessonPlanId

    // Generated lesson starts as a draft (reviewedAt === null) with classroomId set.
    const draft1 = await supertest(app.getHttpServer())
      .get(`/api/v1/lessons/${lessonId1}`)
      .set(...authHeader(owner.accessToken))
    expect(draft1.status).toBe(200)
    expect(draft1.body.classroomId).toBe(ownerClass.id)
    expect(draft1.body.reviewedAt).toBeNull()

    // Calendar event is linked to the new draft lesson.
    const eventsBeforeReview = await supertest(app.getHttpServer())
      .get('/api/v1/calendar/events')
      .query({ from: '2026-06-10T00:00:00.000Z', to: '2026-06-11T00:00:00.000Z' })
      .set(...authHeader(owner.accessToken))
    expect(eventsBeforeReview.status).toBe(200)
    expect(eventsBeforeReview.body.items[0].lessonPlanId).toBe(lessonId1)
    expect(eventsBeforeReview.body.items[0].lessonPlan).toEqual({
      id: lessonId1,
      title: 'Introduction to fractions',
      reviewedAt: null,
    })

    // Marking reviewed: true sets reviewedAt without altering content.
    const reviewed = await supertest(app.getHttpServer())
      .patch(`/api/v1/lessons/${lessonId1}`)
      .set(...authHeader(owner.accessToken))
      .send({ reviewed: true })
    expect(reviewed.status).toBe(200)
    expect(reviewed.body.title).toBe('Introduction to fractions')
    expect(reviewed.body.reviewedAt).toEqual(expect.any(String))

    // Generate draft 2 and verify any field update also sets reviewedAt.
    stub.enqueue({ kind: 'success', body: VALID_PLAN_RESPONSE })
    const enq2 = await supertest(app.getHttpServer())
      .post('/api/v1/lessons/generate')
      .set(...authHeader(owner.accessToken))
      .send({
        language: 'en',
        input: { subject: 'Math', gradeLevel: '5', topic: 'Decimals', durationMinutes: 45 },
      })
    expect(enq2.status).toBe(202)
    const job2 = await poll(app, owner.accessToken, enq2.body.jobId as string)
    expect(job2.status).toBe('completed')
    const lessonId2 = (job2.result as { lessonPlanId: string }).lessonPlanId

    const edited = await supertest(app.getHttpServer())
      .patch(`/api/v1/lessons/${lessonId2}`)
      .set(...authHeader(owner.accessToken))
      .send({ title: 'Edited decimals' })
    expect(edited.status).toBe(200)
    expect(edited.body.title).toBe('Edited decimals')
    expect(edited.body.reviewedAt).toEqual(expect.any(String))
  })
})

async function poll(
  app: NestFastifyApplication,
  token: string,
  jobId: string,
): Promise<{ status: string; result: unknown }> {
  for (let i = 0; i < 80; i++) {
    const res = await supertest(app.getHttpServer())
      .get(`/api/v1/jobs/${jobId}`)
      .set(...authHeader(token))
    if (res.status === 200) {
      const body = res.body as { status: string; result: unknown }
      if (body.status === 'completed' || body.status === 'failed') return body
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`job ${jobId} did not finish`)
}
