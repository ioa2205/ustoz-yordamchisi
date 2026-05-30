import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { resetDb } from '../helpers/test-db.js'
import { registerAndLogin, authHeader } from '../helpers/auth.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

describe('Presentations — CRUD (e2e)', () => {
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
    title: 'Photosynthesis overview',
    subject: 'Biology',
    language: 'en' as const,
    gradeLevel: '7',
    slides: [
      { title: 'Intro', bullets: ['What is photosynthesis?'] },
      { title: 'Process', bullets: ['Light reactions', 'Calvin cycle'], notes: 'Speaker notes' },
    ],
    tags: ['biology', 'plants'],
  }

  it('creates, lists, gets, updates, soft-deletes a presentation', async () => {
    const owner = await registerAndLogin(app)

    // CREATE
    const create = await supertest(app.getHttpServer())
      .post('/api/v1/presentations')
      .set(...authHeader(owner.accessToken))
      .send(sampleBody)
    expect(create.status).toBe(201)
    const id: string = create.body.id
    expect(id).toBeTruthy()
    expect(create.body.title).toBe('Photosynthesis overview')
    expect(create.body.subject).toBe('Biology')
    expect(create.body.language).toBe('EN')
    expect(create.body.tags).toEqual(['biology', 'plants'])
    expect(create.body.ownerId).toBe(owner.userId)
    expect(create.body.promptVersion).toBe('manual')
    expect(create.body.modelUsed).toBe('manual')
    expect(Array.isArray(create.body.slides)).toBe(true)
    expect(create.body.slides).toHaveLength(2)

    // LIST shows it
    const list = await supertest(app.getHttpServer())
      .get('/api/v1/presentations')
      .set(...authHeader(owner.accessToken))
    expect(list.status).toBe(200)
    expect(list.body.items).toHaveLength(1)
    expect(list.body.items[0].id).toBe(id)
    expect(list.body.nextCursor).toBeNull()

    // GET
    const get = await supertest(app.getHttpServer())
      .get(`/api/v1/presentations/${id}`)
      .set(...authHeader(owner.accessToken))
    expect(get.status).toBe(200)
    expect(get.body.id).toBe(id)

    // PATCH
    const patch = await supertest(app.getHttpServer())
      .patch(`/api/v1/presentations/${id}`)
      .set(...authHeader(owner.accessToken))
      .send({ title: 'Renamed deck', tags: ['updated'] })
    expect(patch.status).toBe(200)
    expect(patch.body.title).toBe('Renamed deck')
    expect(patch.body.tags).toEqual(['updated'])
    // Untouched fields are preserved
    expect(patch.body.subject).toBe('Biology')

    // DELETE (soft)
    const del = await supertest(app.getHttpServer())
      .delete(`/api/v1/presentations/${id}`)
      .set(...authHeader(owner.accessToken))
    expect(del.status).toBe(204)

    // Soft-deleted row not visible in list/get
    const listAfter = await supertest(app.getHttpServer())
      .get('/api/v1/presentations')
      .set(...authHeader(owner.accessToken))
    expect(listAfter.status).toBe(200)
    const ids = (listAfter.body.items as { id: string }[]).map((i) => i.id)
    expect(ids).not.toContain(id)

    const getAfter = await supertest(app.getHttpServer())
      .get(`/api/v1/presentations/${id}`)
      .set(...authHeader(owner.accessToken))
    expect(getAfter.status).toBe(404)
  })

  it('rejects cross-user read / update / delete with 404 (ownership)', async () => {
    const owner = await registerAndLogin(app)
    const intruder = await registerAndLogin(app)

    const create = await supertest(app.getHttpServer())
      .post('/api/v1/presentations')
      .set(...authHeader(owner.accessToken))
      .send(sampleBody)
    expect(create.status).toBe(201)
    const id: string = create.body.id

    const intruderGet = await supertest(app.getHttpServer())
      .get(`/api/v1/presentations/${id}`)
      .set(...authHeader(intruder.accessToken))
    expect(intruderGet.status).toBe(404)

    const intruderPatch = await supertest(app.getHttpServer())
      .patch(`/api/v1/presentations/${id}`)
      .set(...authHeader(intruder.accessToken))
      .send({ title: 'Hijack' })
    expect(intruderPatch.status).toBe(404)

    const intruderDelete = await supertest(app.getHttpServer())
      .delete(`/api/v1/presentations/${id}`)
      .set(...authHeader(intruder.accessToken))
    expect(intruderDelete.status).toBe(404)

    // Intruder cannot see it in their own (empty) list
    const intruderList = await supertest(app.getHttpServer())
      .get('/api/v1/presentations')
      .set(...authHeader(intruder.accessToken))
    expect(intruderList.status).toBe(200)
    expect(intruderList.body.items).toHaveLength(0)

    // Owner's copy is untouched
    const ownerGet = await supertest(app.getHttpServer())
      .get(`/api/v1/presentations/${id}`)
      .set(...authHeader(owner.accessToken))
    expect(ownerGet.status).toBe(200)
    expect(ownerGet.body.title).toBe('Photosynthesis overview')
  })

  it('requires authentication', async () => {
    const unauth = await supertest(app.getHttpServer()).get('/api/v1/presentations')
    expect(unauth.status).toBe(401)
  })

  it('validates the create body (rejects unknown/invalid fields)', async () => {
    const owner = await registerAndLogin(app)

    // Missing required `slides`
    const missingSlides = await supertest(app.getHttpServer())
      .post('/api/v1/presentations')
      .set(...authHeader(owner.accessToken))
      .send({ title: 'No slides', subject: 'Math' })
    expect(missingSlides.status).toBe(400)

    // Unknown field rejected by .strict()
    const unknownField = await supertest(app.getHttpServer())
      .post('/api/v1/presentations')
      .set(...authHeader(owner.accessToken))
      .send({ ...sampleBody, bogus: true })
    expect(unknownField.status).toBe(400)
  })

  it('paginates with cursor', async () => {
    const owner = await registerAndLogin(app)
    for (let i = 0; i < 5; i++) {
      const res = await supertest(app.getHttpServer())
        .post('/api/v1/presentations')
        .set(...authHeader(owner.accessToken))
        .send({ ...sampleBody, title: `Deck ${i}` })
      expect(res.status).toBe(201)
    }

    const page1 = await supertest(app.getHttpServer())
      .get('/api/v1/presentations?limit=2')
      .set(...authHeader(owner.accessToken))
    expect(page1.status).toBe(200)
    expect(page1.body.items).toHaveLength(2)
    expect(page1.body.nextCursor).toBeTruthy()

    const page2 = await supertest(app.getHttpServer())
      .get(`/api/v1/presentations?limit=2&cursor=${page1.body.nextCursor}`)
      .set(...authHeader(owner.accessToken))
    expect(page2.status).toBe(200)
    expect(page2.body.items).toHaveLength(2)

    const ids1 = new Set((page1.body.items as { id: string }[]).map((i) => i.id))
    const ids2 = new Set((page2.body.items as { id: string }[]).map((i) => i.id))
    expect([...ids1].some((id) => ids2.has(id))).toBe(false)
  })

  it('supports subject/tag filtering on list', async () => {
    const owner = await registerAndLogin(app)

    await supertest(app.getHttpServer())
      .post('/api/v1/presentations')
      .set(...authHeader(owner.accessToken))
      .send({ ...sampleBody, title: 'Bio deck', subject: 'Biology', tags: ['bio'] })
    await supertest(app.getHttpServer())
      .post('/api/v1/presentations')
      .set(...authHeader(owner.accessToken))
      .send({ ...sampleBody, title: 'Math deck', subject: 'Math', tags: ['algebra'] })

    const bySubject = await supertest(app.getHttpServer())
      .get('/api/v1/presentations?subject=Math')
      .set(...authHeader(owner.accessToken))
    expect(bySubject.status).toBe(200)
    expect(bySubject.body.items).toHaveLength(1)
    expect(bySubject.body.items[0].subject).toBe('Math')

    const byTag = await supertest(app.getHttpServer())
      .get('/api/v1/presentations?tags=bio')
      .set(...authHeader(owner.accessToken))
    expect(byTag.status).toBe(200)
    expect(byTag.body.items).toHaveLength(1)
    expect(byTag.body.items[0].title).toBe('Bio deck')
  })

  it('enqueues an export job for an owned presentation', async () => {
    const owner = await registerAndLogin(app)

    const create = await supertest(app.getHttpServer())
      .post('/api/v1/presentations')
      .set(...authHeader(owner.accessToken))
      .send(sampleBody)
    expect(create.status).toBe(201)
    const id: string = create.body.id

    const exp = await supertest(app.getHttpServer())
      .post(`/api/v1/presentations/${id}/export`)
      .set(...authHeader(owner.accessToken))
      .send({ format: 'pptx' })
    expect(exp.status).toBe(202)
    expect(exp.body.status).toBe('queued')
    expect(exp.body.jobId).toBeTruthy()

    // Unsupported format for presentations -> 400 (only pptx/pdf allowed by schema)
    const badFormat = await supertest(app.getHttpServer())
      .post(`/api/v1/presentations/${id}/export`)
      .set(...authHeader(owner.accessToken))
      .send({ format: 'docx' })
    expect(badFormat.status).toBe(400)

    // Cross-user export -> 404 (ownership checked before enqueue)
    const intruder = await registerAndLogin(app)
    const intruderExport = await supertest(app.getHttpServer())
      .post(`/api/v1/presentations/${id}/export`)
      .set(...authHeader(intruder.accessToken))
      .send({ format: 'pptx' })
    expect(intruderExport.status).toBe(404)
  })

  it('POST /presentations/generate is not implemented (501)', async () => {
    const owner = await registerAndLogin(app)

    const gen = await supertest(app.getHttpServer())
      .post('/api/v1/presentations/generate')
      .set(...authHeader(owner.accessToken))
      .send({})
    expect(gen.status).toBe(501)
  })
})
