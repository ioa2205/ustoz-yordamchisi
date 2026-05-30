import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

describe('Lessons — CRUD (e2e)', () => {
  let app: NestFastifyApplication
  let prisma: PrismaService

  beforeAll(async () => {
    app = await createTestApp()
    prisma = app.get(PrismaService)
  })

  beforeEach(async () => {
    await prisma.libraryFavorite.deleteMany({})
    await prisma.lessonPlan.deleteMany({})
    await purgeAuthState(app)
  })

  afterAll(async () => {
    await app.close()
  })

  const sampleBody = {
    title: 'Fractions intro',
    subject: 'Math',
    language: 'en' as const,
    gradeLevel: '5',
    objectives: ['Identify numerator and denominator'],
    materials: ['Whiteboard'],
    activities: [],
    tags: ['math', 'fractions'],
  }

  it('creates, lists, gets, updates, soft-deletes, and rejects cross-user reads', async () => {
    const owner = await registerAndLogin(app)
    const intruder = await registerAndLogin(app, `intruder+${Date.now()}@test.local`)

    // CREATE
    const create = await supertest(app.getHttpServer())
      .post('/api/v1/lessons')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send(sampleBody)
    expect(create.status).toBe(201)
    const id: string = create.body.id
    expect(create.body.title).toBe('Fractions intro')
    expect(create.body.tags).toEqual(['math', 'fractions'])

    // LIST shows it
    const list = await supertest(app.getHttpServer())
      .get('/api/v1/lessons')
      .set('Authorization', `Bearer ${owner.accessToken}`)
    expect(list.status).toBe(200)
    expect(list.body.items).toHaveLength(1)
    expect(list.body.items[0].id).toBe(id)

    // GET
    const get = await supertest(app.getHttpServer())
      .get(`/api/v1/lessons/${id}`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
    expect(get.status).toBe(200)

    // PATCH
    const patch = await supertest(app.getHttpServer())
      .patch(`/api/v1/lessons/${id}`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ title: 'Renamed', tags: ['updated'] })
    expect(patch.status).toBe(200)
    expect(patch.body.title).toBe('Renamed')
    expect(patch.body.tags).toEqual(['updated'])

    // Cross-user access -> 404
    const intruderRead = await supertest(app.getHttpServer())
      .get(`/api/v1/lessons/${id}`)
      .set('Authorization', `Bearer ${intruder.accessToken}`)
    expect(intruderRead.status).toBe(404)

    const intruderPatch = await supertest(app.getHttpServer())
      .patch(`/api/v1/lessons/${id}`)
      .set('Authorization', `Bearer ${intruder.accessToken}`)
      .send({ title: 'Hijack' })
    expect(intruderPatch.status).toBe(404)

    // DUPLICATE
    const dup = await supertest(app.getHttpServer())
      .post(`/api/v1/lessons/${id}/duplicate`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
    expect(dup.status).toBe(201)
    expect(dup.body.title).toBe('Renamed (copy)')
    expect(dup.body.id).not.toBe(id)

    // DELETE (soft)
    const del = await supertest(app.getHttpServer())
      .delete(`/api/v1/lessons/${id}`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
    expect(del.status).toBe(204)

    // Soft-deleted row not visible in list/get
    const listAfter = await supertest(app.getHttpServer())
      .get('/api/v1/lessons')
      .set('Authorization', `Bearer ${owner.accessToken}`)
    expect(listAfter.status).toBe(200)
    const ids = (listAfter.body.items as { id: string }[]).map((i) => i.id)
    expect(ids).not.toContain(id)

    const getAfter = await supertest(app.getHttpServer())
      .get(`/api/v1/lessons/${id}`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
    expect(getAfter.status).toBe(404)
  })

  it('paginates with cursor', async () => {
    const owner = await registerAndLogin(app)
    // Seed 5 lessons
    for (let i = 0; i < 5; i++) {
      await supertest(app.getHttpServer())
        .post('/api/v1/lessons')
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ ...sampleBody, title: `Lesson ${i}` })
    }

    const page1 = await supertest(app.getHttpServer())
      .get('/api/v1/lessons?limit=2')
      .set('Authorization', `Bearer ${owner.accessToken}`)
    expect(page1.status).toBe(200)
    expect(page1.body.items).toHaveLength(2)
    expect(page1.body.nextCursor).toBeTruthy()

    const page2 = await supertest(app.getHttpServer())
      .get(`/api/v1/lessons?limit=2&cursor=${page1.body.nextCursor}`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
    expect(page2.status).toBe(200)
    expect(page2.body.items).toHaveLength(2)

    const ids1 = new Set((page1.body.items as { id: string }[]).map((i) => i.id))
    const ids2 = new Set((page2.body.items as { id: string }[]).map((i) => i.id))
    expect([...ids1].some((id) => ids2.has(id))).toBe(false)
  })
})
