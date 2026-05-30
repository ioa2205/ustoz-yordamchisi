import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { resetDb } from '../helpers/test-db.js'
import { registerAndLogin, authHeader, type RegisteredUser } from '../helpers/auth.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

const BASE = '/api/v1/resources'

function makeBody(over: Partial<Record<string, unknown>> = {}): Record<string, unknown> {
  return {
    title: 'Photosynthesis Worksheet',
    subject: 'Biology',
    gradeLevel: '7',
    language: 'en',
    content: { kind: 'WORKSHEET', body: 'Fill in the blanks about chlorophyll.' },
    tags: ['biology', 'plants'],
    ...over,
  }
}

async function createResource(
  app: NestFastifyApplication,
  user: RegisteredUser,
  over: Partial<Record<string, unknown>> = {},
): Promise<{ id: string; body: Record<string, unknown> }> {
  const res = await supertest(app.getHttpServer())
    .post(BASE)
    .set(...authHeader(user.accessToken))
    .send(makeBody(over))
  expect(res.status).toBe(201)
  return { id: res.body.id, body: res.body }
}

describe('Resources CRUD (e2e)', () => {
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

  describe('POST /resources', () => {
    it('creates a manual resource and returns the serialized item', async () => {
      const user = await registerAndLogin(app)
      const res = await supertest(app.getHttpServer())
        .post(BASE)
        .set(...authHeader(user.accessToken))
        .send(makeBody())

      expect(res.status).toBe(201)
      expect(res.body.id).toBeTruthy()
      expect(res.body.ownerId).toBe(user.userId)
      expect(res.body.title).toBe('Photosynthesis Worksheet')
      expect(res.body.subject).toBe('Biology')
      expect(res.body.gradeLevel).toBe('7')
      expect(res.body.language).toBe('EN') // 'en' -> Locale.EN
      expect(res.body.tags).toEqual(['biology', 'plants'])
      expect(res.body.promptVersion).toBe('manual')
      expect(res.body.modelUsed).toBe('manual')
      expect(res.body.content).toMatchObject({ kind: 'WORKSHEET', body: expect.any(String) })
      expect(typeof res.body.createdAt).toBe('string')
    })

    it('defaults language to EN and gradeLevel to null when omitted', async () => {
      const user = await registerAndLogin(app)
      const res = await supertest(app.getHttpServer())
        .post(BASE)
        .set(...authHeader(user.accessToken))
        .send({
          title: 'No Grade Resource',
          subject: 'Math',
          content: { kind: 'EXERCISES', body: 'Solve.' },
        })

      expect(res.status).toBe(201)
      expect(res.body.language).toBe('EN')
      expect(res.body.gradeLevel).toBeNull()
      expect(res.body.tags).toEqual([])
    })

    it('rejects an invalid body (bad content.kind) with 400', async () => {
      const user = await registerAndLogin(app)
      const res = await supertest(app.getHttpServer())
        .post(BASE)
        .set(...authHeader(user.accessToken))
        .send(makeBody({ content: { kind: 'NOT_A_KIND', body: 'x' } }))

      expect(res.status).toBe(400)
    })

    it('requires authentication (401)', async () => {
      const res = await supertest(app.getHttpServer()).post(BASE).send(makeBody())
      expect(res.status).toBe(401)
    })
  })

  describe('GET /resources/:id', () => {
    it('returns the owner\'s resource', async () => {
      const user = await registerAndLogin(app)
      const { id } = await createResource(app, user)

      const res = await supertest(app.getHttpServer())
        .get(`${BASE}/${id}`)
        .set(...authHeader(user.accessToken))

      expect(res.status).toBe(200)
      expect(res.body.id).toBe(id)
      expect(res.body.ownerId).toBe(user.userId)
    })

    it('returns 404 for an unknown id', async () => {
      const user = await registerAndLogin(app)
      const res = await supertest(app.getHttpServer())
        .get(`${BASE}/non-existent-id`)
        .set(...authHeader(user.accessToken))
      expect(res.status).toBe(404)
    })
  })

  describe('GET /resources (listing & filtering)', () => {
    it('lists only the requesting user\'s resources', async () => {
      const user = await registerAndLogin(app)
      await createResource(app, user, { title: 'Mine A', subject: 'Biology' })
      await createResource(app, user, { title: 'Mine B', subject: 'Chemistry' })

      const res = await supertest(app.getHttpServer())
        .get(BASE)
        .set(...authHeader(user.accessToken))

      expect(res.status).toBe(200)
      expect(Array.isArray(res.body.items)).toBe(true)
      expect(res.body.items).toHaveLength(2)
      expect(res.body.nextCursor).toBeNull()
      for (const item of res.body.items as { ownerId: string }[]) {
        expect(item.ownerId).toBe(user.userId)
      }
    })

    it('does not return another user\'s resources', async () => {
      const owner = await registerAndLogin(app)
      const other = await registerAndLogin(app)
      await createResource(app, owner, { title: 'Owner Only' })

      const res = await supertest(app.getHttpServer())
        .get(BASE)
        .set(...authHeader(other.accessToken))
      expect(res.status).toBe(200)
      expect(res.body.items).toHaveLength(0)
    })

    it('filters by subject (case-insensitive)', async () => {
      const user = await registerAndLogin(app)
      await createResource(app, user, { title: 'Bio 1', subject: 'Biology' })
      await createResource(app, user, { title: 'Chem 1', subject: 'Chemistry' })

      const res = await supertest(app.getHttpServer())
        .get(`${BASE}?subject=biology`)
        .set(...authHeader(user.accessToken))

      expect(res.status).toBe(200)
      expect(res.body.items).toHaveLength(1)
      expect(res.body.items[0].subject).toBe('Biology')
    })

    it('filters by gradeLevel', async () => {
      const user = await registerAndLogin(app)
      await createResource(app, user, { title: 'Grade 5', gradeLevel: '5' })
      await createResource(app, user, { title: 'Grade 9', gradeLevel: '9' })

      const res = await supertest(app.getHttpServer())
        .get(`${BASE}?gradeLevel=9`)
        .set(...authHeader(user.accessToken))

      expect(res.status).toBe(200)
      expect(res.body.items).toHaveLength(1)
      expect(res.body.items[0].gradeLevel).toBe('9')
    })

    it('filters by free-text q on title', async () => {
      const user = await registerAndLogin(app)
      await createResource(app, user, { title: 'Volcano Reading', subject: 'Geography' })
      await createResource(app, user, { title: 'Algebra Practice', subject: 'Math' })

      const res = await supertest(app.getHttpServer())
        .get(`${BASE}?q=volcano`)
        .set(...authHeader(user.accessToken))

      expect(res.status).toBe(200)
      expect(res.body.items).toHaveLength(1)
      expect(res.body.items[0].title).toBe('Volcano Reading')
    })

    it('filters by tags (comma-separated, hasSome)', async () => {
      const user = await registerAndLogin(app)
      await createResource(app, user, { title: 'Tagged', tags: ['algebra', 'practice'] })
      await createResource(app, user, { title: 'Untagged', tags: ['geometry'] })

      const res = await supertest(app.getHttpServer())
        .get(`${BASE}?tags=algebra`)
        .set(...authHeader(user.accessToken))

      expect(res.status).toBe(200)
      expect(res.body.items).toHaveLength(1)
      expect(res.body.items[0].tags).toContain('algebra')
    })

    it('paginates with limit + cursor without overlap', async () => {
      const user = await registerAndLogin(app)
      // Create sequentially so createdAt ordering (desc) is stable.
      for (let i = 0; i < 3; i++) {
        await createResource(app, user, { title: `Page Item ${i}` })
      }

      const page1 = await supertest(app.getHttpServer())
        .get(`${BASE}?limit=2`)
        .set(...authHeader(user.accessToken))
      expect(page1.status).toBe(200)
      expect(page1.body.items).toHaveLength(2)
      expect(page1.body.nextCursor).toBeTruthy()

      const page2 = await supertest(app.getHttpServer())
        .get(`${BASE}?limit=2&cursor=${page1.body.nextCursor}`)
        .set(...authHeader(user.accessToken))
      expect(page2.status).toBe(200)
      expect(page2.body.items).toHaveLength(1)
      expect(page2.body.nextCursor).toBeNull()

      const page1Ids = new Set((page1.body.items as { id: string }[]).map((i) => i.id))
      for (const item of page2.body.items as { id: string }[]) {
        expect(page1Ids.has(item.id)).toBe(false)
      }
    })
  })

  describe('PATCH /resources/:id', () => {
    it('updates allowed fields and leaves others intact', async () => {
      const user = await registerAndLogin(app)
      const { id } = await createResource(app, user)

      const res = await supertest(app.getHttpServer())
        .patch(`${BASE}/${id}`)
        .set(...authHeader(user.accessToken))
        .send({ title: 'Renamed Worksheet', tags: ['updated'] })

      expect(res.status).toBe(200)
      expect(res.body.id).toBe(id)
      expect(res.body.title).toBe('Renamed Worksheet')
      expect(res.body.tags).toEqual(['updated'])
      expect(res.body.subject).toBe('Biology') // untouched
    })

    it('returns 404 when updating an unknown id', async () => {
      const user = await registerAndLogin(app)
      const res = await supertest(app.getHttpServer())
        .patch(`${BASE}/missing`)
        .set(...authHeader(user.accessToken))
        .send({ title: 'x' })
      expect(res.status).toBe(404)
    })
  })

  describe('DELETE /resources/:id', () => {
    it('soft-deletes a resource (204) and removes it from reads', async () => {
      const user = await registerAndLogin(app)
      const { id } = await createResource(app, user)

      const del = await supertest(app.getHttpServer())
        .delete(`${BASE}/${id}`)
        .set(...authHeader(user.accessToken))
      expect(del.status).toBe(204)

      const getAfter = await supertest(app.getHttpServer())
        .get(`${BASE}/${id}`)
        .set(...authHeader(user.accessToken))
      expect(getAfter.status).toBe(404)

      const list = await supertest(app.getHttpServer())
        .get(BASE)
        .set(...authHeader(user.accessToken))
      expect(list.body.items).toHaveLength(0)

      // Soft delete: row remains but deletedAt is set.
      const row = await prisma.resource.findUnique({ where: { id } })
      expect(row).not.toBeNull()
      expect(row?.deletedAt).not.toBeNull()
    })

    it('returns 404 when deleting an unknown id', async () => {
      const user = await registerAndLogin(app)
      const res = await supertest(app.getHttpServer())
        .delete(`${BASE}/missing`)
        .set(...authHeader(user.accessToken))
      expect(res.status).toBe(404)
    })
  })

  describe('POST /resources/:id/export', () => {
    it('enqueues an export job (202) for the owner', async () => {
      const user = await registerAndLogin(app)
      const { id } = await createResource(app, user)

      const res = await supertest(app.getHttpServer())
        .post(`${BASE}/${id}/export`)
        .set(...authHeader(user.accessToken))
        .send({ format: 'pdf' })

      expect(res.status).toBe(202)
      expect(res.body.status).toBe('queued')
      expect(res.body.jobId).toBeTruthy()
    })

    it('returns 404 when exporting a resource the user does not own', async () => {
      const owner = await registerAndLogin(app)
      const other = await registerAndLogin(app)
      const { id } = await createResource(app, owner)

      const res = await supertest(app.getHttpServer())
        .post(`${BASE}/${id}/export`)
        .set(...authHeader(other.accessToken))
        .send({ format: 'pdf' })
      expect(res.status).toBe(404)
    })

    it('rejects an unsupported export format with 400', async () => {
      const user = await registerAndLogin(app)
      const { id } = await createResource(app, user)
      const res = await supertest(app.getHttpServer())
        .post(`${BASE}/${id}/export`)
        .set(...authHeader(user.accessToken))
        .send({ format: 'csv' })
      expect(res.status).toBe(400)
    })
  })

  describe('POST /resources/generate', () => {
    it('returns 501 Not Implemented', async () => {
      const user = await registerAndLogin(app)
      const res = await supertest(app.getHttpServer())
        .post(`${BASE}/generate`)
        .set(...authHeader(user.accessToken))
        .send({})
      expect(res.status).toBe(501)
    })
  })

  describe('ownership enforcement', () => {
    it('a different user cannot read, update, or delete another user\'s resource (404)', async () => {
      const owner = await registerAndLogin(app)
      const intruder = await registerAndLogin(app)
      const { id } = await createResource(app, owner)

      const get = await supertest(app.getHttpServer())
        .get(`${BASE}/${id}`)
        .set(...authHeader(intruder.accessToken))
      expect(get.status).toBe(404)

      const patch = await supertest(app.getHttpServer())
        .patch(`${BASE}/${id}`)
        .set(...authHeader(intruder.accessToken))
        .send({ title: 'hijacked' })
      expect(patch.status).toBe(404)

      const del = await supertest(app.getHttpServer())
        .delete(`${BASE}/${id}`)
        .set(...authHeader(intruder.accessToken))
      expect(del.status).toBe(404)

      // Owner's resource is untouched.
      const ownerGet = await supertest(app.getHttpServer())
        .get(`${BASE}/${id}`)
        .set(...authHeader(owner.accessToken))
      expect(ownerGet.status).toBe(200)
      expect(ownerGet.body.title).toBe('Photosynthesis Worksheet')
    })
  })
})
