import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { resetDb } from '../helpers/test-db.js'
import { registerAndLogin, authHeader } from '../helpers/auth.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

describe('Quizzes — CRUD (e2e)', () => {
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

  const sampleBody = {
    title: 'Algebra basics',
    subject: 'Math',
    language: 'en' as const,
    gradeLevel: '7',
    questions: [
      {
        prompt: 'What is 2 + 2?',
        type: 'MULTIPLE_CHOICE' as const,
        choices: ['3', '4', '5'],
        answer: '4',
        points: 1,
      },
      {
        prompt: 'The earth is flat.',
        type: 'TRUE_FALSE' as const,
        answer: false,
      },
    ],
    tags: ['math', 'algebra'],
  }

  it('creates, lists, gets, updates, soft-deletes, and rejects cross-user access', async () => {
    const owner = await registerAndLogin(app)
    const intruder = await registerAndLogin(app)

    // CREATE
    const create = await supertest(app.getHttpServer())
      .post('/api/v1/quizzes')
      .set(...authHeader(owner.accessToken))
      .send(sampleBody)
    expect(create.status).toBe(201)
    const id: string = create.body.id
    expect(id).toBeTruthy()
    expect(create.body.title).toBe('Algebra basics')
    expect(create.body.subject).toBe('Math')
    expect(create.body.gradeLevel).toBe('7')
    expect(create.body.language).toBe('EN')
    expect(create.body.tags).toEqual(['math', 'algebra'])
    expect(create.body.ownerId).toBe(owner.userId)
    expect(create.body.promptVersion).toBe('manual')
    expect(create.body.modelUsed).toBe('manual')
    expect(Array.isArray(create.body.questions)).toBe(true)
    expect(create.body.questions).toHaveLength(2)

    // LIST shows it
    const list = await supertest(app.getHttpServer())
      .get('/api/v1/quizzes')
      .set(...authHeader(owner.accessToken))
    expect(list.status).toBe(200)
    expect(list.body.items).toHaveLength(1)
    expect(list.body.items[0].id).toBe(id)
    expect(list.body.nextCursor).toBeNull()

    // GET one
    const get = await supertest(app.getHttpServer())
      .get(`/api/v1/quizzes/${id}`)
      .set(...authHeader(owner.accessToken))
    expect(get.status).toBe(200)
    expect(get.body.id).toBe(id)

    // PATCH — update title, questions, and tags
    const patch = await supertest(app.getHttpServer())
      .patch(`/api/v1/quizzes/${id}`)
      .set(...authHeader(owner.accessToken))
      .send({
        title: 'Algebra basics (revised)',
        tags: ['updated'],
        questions: [{ prompt: 'Solve x + 1 = 3', type: 'SHORT_ANSWER', answer: '2' }],
      })
    expect(patch.status).toBe(200)
    expect(patch.body.title).toBe('Algebra basics (revised)')
    expect(patch.body.tags).toEqual(['updated'])
    expect(patch.body.questions).toHaveLength(1)

    // Cross-user GET -> 404 (ownership scoped)
    const intruderGet = await supertest(app.getHttpServer())
      .get(`/api/v1/quizzes/${id}`)
      .set(...authHeader(intruder.accessToken))
    expect(intruderGet.status).toBe(404)

    // Cross-user PATCH -> 404
    const intruderPatch = await supertest(app.getHttpServer())
      .patch(`/api/v1/quizzes/${id}`)
      .set(...authHeader(intruder.accessToken))
      .send({ title: 'Hijack' })
    expect(intruderPatch.status).toBe(404)

    // Cross-user DELETE -> 404
    const intruderDelete = await supertest(app.getHttpServer())
      .delete(`/api/v1/quizzes/${id}`)
      .set(...authHeader(intruder.accessToken))
    expect(intruderDelete.status).toBe(404)

    // Intruder's own list does not contain owner's quiz
    const intruderList = await supertest(app.getHttpServer())
      .get('/api/v1/quizzes')
      .set(...authHeader(intruder.accessToken))
    expect(intruderList.status).toBe(200)
    expect(intruderList.body.items).toHaveLength(0)

    // DELETE (soft)
    const del = await supertest(app.getHttpServer())
      .delete(`/api/v1/quizzes/${id}`)
      .set(...authHeader(owner.accessToken))
    expect(del.status).toBe(204)

    // Soft-deleted row is not visible via list or get
    const listAfter = await supertest(app.getHttpServer())
      .get('/api/v1/quizzes')
      .set(...authHeader(owner.accessToken))
    expect(listAfter.status).toBe(200)
    const ids = (listAfter.body.items as { id: string }[]).map((i) => i.id)
    expect(ids).not.toContain(id)

    const getAfter = await supertest(app.getHttpServer())
      .get(`/api/v1/quizzes/${id}`)
      .set(...authHeader(owner.accessToken))
    expect(getAfter.status).toBe(404)
  })

  it('GET /quizzes/:id returns 404 for an unknown id', async () => {
    const owner = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .get('/api/v1/quizzes/does-not-exist')
      .set(...authHeader(owner.accessToken))
    expect(res.status).toBe(404)
  })

  it('rejects an invalid create body with 400', async () => {
    const owner = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/quizzes')
      .set(...authHeader(owner.accessToken))
      // missing required `title` and `questions`
      .send({ subject: 'Math' })
    expect(res.status).toBe(400)
  })

  it('requires authentication', async () => {
    const res = await supertest(app.getHttpServer()).get('/api/v1/quizzes')
    expect(res.status).toBe(401)
  })

  it('paginates with a cursor', async () => {
    const owner = await registerAndLogin(app)
    for (let i = 0; i < 5; i++) {
      const c = await supertest(app.getHttpServer())
        .post('/api/v1/quizzes')
        .set(...authHeader(owner.accessToken))
        .send({ ...sampleBody, title: `Quiz ${i}` })
      expect(c.status).toBe(201)
    }

    const page1 = await supertest(app.getHttpServer())
      .get('/api/v1/quizzes?limit=2')
      .set(...authHeader(owner.accessToken))
    expect(page1.status).toBe(200)
    expect(page1.body.items).toHaveLength(2)
    expect(page1.body.nextCursor).toBeTruthy()

    const page2 = await supertest(app.getHttpServer())
      .get(`/api/v1/quizzes?limit=2&cursor=${page1.body.nextCursor}`)
      .set(...authHeader(owner.accessToken))
    expect(page2.status).toBe(200)
    expect(page2.body.items).toHaveLength(2)

    const ids1 = new Set((page1.body.items as { id: string }[]).map((i) => i.id))
    const ids2 = new Set((page2.body.items as { id: string }[]).map((i) => i.id))
    expect([...ids1].some((qid) => ids2.has(qid))).toBe(false)
  })

  it('filters the list by subject, tag, and q', async () => {
    const owner = await registerAndLogin(app)
    const mathQuiz = await supertest(app.getHttpServer())
      .post('/api/v1/quizzes')
      .set(...authHeader(owner.accessToken))
      .send({ ...sampleBody, title: 'Math quiz', subject: 'Math', tags: ['algebra'] })
    expect(mathQuiz.status).toBe(201)
    const scienceQuiz = await supertest(app.getHttpServer())
      .post('/api/v1/quizzes')
      .set(...authHeader(owner.accessToken))
      .send({ ...sampleBody, title: 'Biology quiz', subject: 'Science', tags: ['cells'] })
    expect(scienceQuiz.status).toBe(201)

    const bySubject = await supertest(app.getHttpServer())
      .get('/api/v1/quizzes?subject=Science')
      .set(...authHeader(owner.accessToken))
    expect(bySubject.status).toBe(200)
    expect(bySubject.body.items).toHaveLength(1)
    expect(bySubject.body.items[0].id).toBe(scienceQuiz.body.id)

    const byTag = await supertest(app.getHttpServer())
      .get('/api/v1/quizzes?tags=algebra')
      .set(...authHeader(owner.accessToken))
    expect(byTag.status).toBe(200)
    expect(byTag.body.items).toHaveLength(1)
    expect(byTag.body.items[0].id).toBe(mathQuiz.body.id)

    const byQuery = await supertest(app.getHttpServer())
      .get('/api/v1/quizzes?q=biology')
      .set(...authHeader(owner.accessToken))
    expect(byQuery.status).toBe(200)
    expect(byQuery.body.items).toHaveLength(1)
    expect(byQuery.body.items[0].id).toBe(scienceQuiz.body.id)
  })

  it('POST /quizzes/generate is not yet implemented (501)', async () => {
    const owner = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/quizzes/generate')
      .set(...authHeader(owner.accessToken))
      .send({})
    expect(res.status).toBe(501)
  })

  it('POST /quizzes/:id/scan enqueues a scan job (202) and enforces ownership', async () => {
    const owner = await registerAndLogin(app)
    const intruder = await registerAndLogin(app)

    const create = await supertest(app.getHttpServer())
      .post('/api/v1/quizzes')
      .set(...authHeader(owner.accessToken))
      .send(sampleBody)
    expect(create.status).toBe(201)
    const id: string = create.body.id

    const scan = await supertest(app.getHttpServer())
      .post(`/api/v1/quizzes/${id}/scan`)
      .set(...authHeader(owner.accessToken))
      .send({ fileId: 'file_123' })
    expect(scan.status).toBe(202)
    expect(scan.body.status).toBe('queued')
    expect(scan.body.jobId).toBeTruthy()
    expect(scan.body.requestId).toBeTruthy()

    // Ownership: another user cannot scan it (404 before enqueue)
    const intruderScan = await supertest(app.getHttpServer())
      .post(`/api/v1/quizzes/${id}/scan`)
      .set(...authHeader(intruder.accessToken))
      .send({ fileId: 'file_123' })
    expect(intruderScan.status).toBe(404)

    // Scanning an unknown quiz -> 404
    const missingScan = await supertest(app.getHttpServer())
      .post('/api/v1/quizzes/unknown-id/scan')
      .set(...authHeader(owner.accessToken))
      .send({ fileId: 'file_123' })
    expect(missingScan.status).toBe(404)
  })

  it('POST /quizzes/:id/export enqueues an export job (202) and validates format', async () => {
    const owner = await registerAndLogin(app)
    const intruder = await registerAndLogin(app)

    const create = await supertest(app.getHttpServer())
      .post('/api/v1/quizzes')
      .set(...authHeader(owner.accessToken))
      .send(sampleBody)
    expect(create.status).toBe(201)
    const id: string = create.body.id

    const exp = await supertest(app.getHttpServer())
      .post(`/api/v1/quizzes/${id}/export`)
      .set(...authHeader(owner.accessToken))
      .send({ format: 'pdf' })
    expect(exp.status).toBe(202)
    expect(exp.body.status).toBe('queued')
    expect(exp.body.jobId).toBeTruthy()

    // Invalid format rejected by validation (400)
    const badFormat = await supertest(app.getHttpServer())
      .post(`/api/v1/quizzes/${id}/export`)
      .set(...authHeader(owner.accessToken))
      .send({ format: 'pptx' })
    expect(badFormat.status).toBe(400)

    // Ownership: another user cannot export it (404)
    const intruderExport = await supertest(app.getHttpServer())
      .post(`/api/v1/quizzes/${id}/export`)
      .set(...authHeader(intruder.accessToken))
      .send({ format: 'pdf' })
    expect(intruderExport.status).toBe(404)
  })
})
