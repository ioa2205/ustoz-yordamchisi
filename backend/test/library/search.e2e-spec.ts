import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { Locale } from '@prisma/client'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

describe('Library — unified search (e2e)', () => {
  let app: NestFastifyApplication
  let prisma: PrismaService

  beforeAll(async () => {
    app = await createTestApp()
    prisma = app.get(PrismaService)
  })

  beforeEach(async () => {
    await prisma.libraryFavorite.deleteMany({})
    await prisma.lessonPlan.deleteMany({})
    await prisma.resource.deleteMany({})
    await prisma.presentation.deleteMany({})
    await prisma.quiz.deleteMany({})
    await purgeAuthState(app)
  })

  afterAll(async () => {
    await app.close()
  })

  async function seed(ownerId: string): Promise<void> {
    for (let i = 0; i < 5; i++) {
      await prisma.lessonPlan.create({
        data: {
          ownerId,
          title: `Lesson ${i}`,
          subject: 'Math',
          gradeLevel: '5',
          language: Locale.EN,
          objectives: [],
          materials: [],
          activities: [],
          tags: i % 2 === 0 ? ['algebra'] : ['geometry'],
          promptVersion: 'manual',
          modelUsed: 'manual',
        },
      })
    }
    for (let i = 0; i < 5; i++) {
      await prisma.resource.create({
        data: {
          ownerId,
          title: `Resource ${i}`,
          subject: 'Science',
          language: Locale.EN,
          content: { kind: 'WORKSHEET', body: 'x' },
          tags: ['biology'],
          promptVersion: 'manual',
          modelUsed: 'manual',
        },
      })
    }
    for (let i = 0; i < 5; i++) {
      await prisma.quiz.create({
        data: {
          ownerId,
          title: `Quiz ${i}`,
          subject: 'History',
          language: Locale.EN,
          questions: [],
          promptVersion: 'manual',
          modelUsed: 'manual',
        },
      })
    }
  }

  it('returns items from all four types and paginates', async () => {
    const user = await registerAndLogin(app)
    await seed(user.userId)

    const res = await supertest(app.getHttpServer())
      .get('/api/v1/library?limit=20')
      .set('Authorization', `Bearer ${user.accessToken}`)
    expect(res.status).toBe(200)
    expect(res.body.items).toHaveLength(15)
    const types = new Set((res.body.items as { type: string }[]).map((i) => i.type))
    expect(types).toEqual(new Set(['LESSON_PLAN', 'RESOURCE', 'QUIZ']))

    // Pagination
    const page1 = await supertest(app.getHttpServer())
      .get('/api/v1/library?limit=5')
      .set('Authorization', `Bearer ${user.accessToken}`)
    expect(page1.body.items).toHaveLength(5)
    expect(page1.body.nextCursor).toBeTruthy()
  })

  it('filters by type', async () => {
    const user = await registerAndLogin(app)
    await seed(user.userId)
    const res = await supertest(app.getHttpServer())
      .get('/api/v1/library?type=LESSON_PLAN&limit=20')
      .set('Authorization', `Bearer ${user.accessToken}`)
    expect(res.status).toBe(200)
    expect(res.body.items).toHaveLength(5)
    expect((res.body.items as { type: string }[]).every((i) => i.type === 'LESSON_PLAN')).toBe(true)
  })

  it('filters by tag', async () => {
    const user = await registerAndLogin(app)
    await seed(user.userId)
    const res = await supertest(app.getHttpServer())
      .get('/api/v1/library?tags=algebra')
      .set('Authorization', `Bearer ${user.accessToken}`)
    expect(res.status).toBe(200)
    expect(res.body.items.length).toBeGreaterThan(0)
    expect(
      (res.body.items as { tags: string[] }[]).every((i) => i.tags.includes('algebra')),
    ).toBe(true)
  })

  it('filters by q (case-insensitive title match)', async () => {
    const user = await registerAndLogin(app)
    await seed(user.userId)
    const res = await supertest(app.getHttpServer())
      .get('/api/v1/library?q=quiz')
      .set('Authorization', `Bearer ${user.accessToken}`)
    expect(res.status).toBe(200)
    expect(res.body.items.length).toBe(5)
    expect((res.body.items as { type: string }[]).every((i) => i.type === 'QUIZ')).toBe(true)
  })

  it('favorite / unfavorite reflects in list and supports favoritesOnly filter', async () => {
    const user = await registerAndLogin(app)
    await seed(user.userId)
    const lesson = await prisma.lessonPlan.findFirst({ where: { ownerId: user.userId } })
    const itemId = lesson!.id

    const fav = await supertest(app.getHttpServer())
      .post('/api/v1/library/favorite')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ type: 'LESSON_PLAN', itemId })
    expect(fav.status).toBe(201)

    const onlyFav = await supertest(app.getHttpServer())
      .get('/api/v1/library?favoritesOnly=true')
      .set('Authorization', `Bearer ${user.accessToken}`)
    expect(onlyFav.status).toBe(200)
    expect(onlyFav.body.items).toHaveLength(1)
    expect(onlyFav.body.items[0].id).toBe(itemId)
    expect(onlyFav.body.items[0].isFavorite).toBe(true)

    const unfav = await supertest(app.getHttpServer())
      .delete(`/api/v1/library/favorite/LESSON_PLAN/${itemId}`)
      .set('Authorization', `Bearer ${user.accessToken}`)
    expect(unfav.status).toBe(204)

    const onlyFavAfter = await supertest(app.getHttpServer())
      .get('/api/v1/library?favoritesOnly=true')
      .set('Authorization', `Bearer ${user.accessToken}`)
    expect(onlyFavAfter.body.items).toHaveLength(0)
  })

  it('rejects favoriting a non-owned item (404)', async () => {
    const owner = await registerAndLogin(app)
    const intruder = await registerAndLogin(app, `intruder+${Date.now()}@test.local`)
    await seed(owner.userId)
    const lesson = await prisma.lessonPlan.findFirst({ where: { ownerId: owner.userId } })
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/library/favorite')
      .set('Authorization', `Bearer ${intruder.accessToken}`)
      .send({ type: 'LESSON_PLAN', itemId: lesson!.id })
    expect(res.status).toBe(404)
  })
})
