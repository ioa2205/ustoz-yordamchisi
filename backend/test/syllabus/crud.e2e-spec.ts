import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { resetDb } from '../helpers/test-db.js'
import { authHeader, registerAndLogin } from '../helpers/auth.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

/**
 * Unit + topic CRUD, nesting and ownership for the syllabus module.
 * Reorder behaviour is covered by reorder.e2e-spec.ts and intentionally not
 * duplicated here.
 */
describe('Syllabus — unit & topic CRUD (e2e)', () => {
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

  const server = () => app.getHttpServer()

  /** Creates an owned classroom via the API and returns its id. */
  async function createClassroom(token: string, name = 'Algebra I'): Promise<string> {
    const res = await supertest(server())
      .post('/api/v1/classrooms')
      .set(...authHeader(token))
      .send({ name, subject: 'Math' })
    expect(res.status).toBe(201)
    return res.body.id as string
  }

  async function createUnit(
    token: string,
    classroomId: string,
    body: Record<string, unknown>,
  ) {
    return supertest(server())
      .post(`/api/v1/classrooms/${classroomId}/syllabus/units`)
      .set(...authHeader(token))
      .send(body)
  }

  async function createTopic(token: string, unitId: string, body: Record<string, unknown>) {
    return supertest(server())
      .post(`/api/v1/syllabus/units/${unitId}/topics`)
      .set(...authHeader(token))
      .send(body)
  }

  // ─── Unit CRUD ────────────────────────────────────────────────────────────

  it('creates a unit, lists it via the syllabus GET, updates and deletes it', async () => {
    const owner = await registerAndLogin(app)
    const classroomId = await createClassroom(owner.accessToken)

    // CREATE
    const create = await createUnit(owner.accessToken, classroomId, {
      title: 'Unit One',
      description: 'Intro material',
    })
    expect(create.status).toBe(201)
    expect(create.body.title).toBe('Unit One')
    expect(create.body.description).toBe('Intro material')
    expect(create.body.classroomId).toBe(classroomId)
    expect(create.body.order).toBe(0)
    const unitId: string = create.body.id

    // LIST (GET syllabus) — unit present with empty topics array
    const list = await supertest(server())
      .get(`/api/v1/classrooms/${classroomId}/syllabus`)
      .set(...authHeader(owner.accessToken))
    expect(list.status).toBe(200)
    expect(list.body.units).toHaveLength(1)
    expect(list.body.units[0].id).toBe(unitId)
    expect(list.body.units[0].topics).toEqual([])

    // UPDATE — partial patch only touches provided fields
    const update = await supertest(server())
      .patch(`/api/v1/syllabus/units/${unitId}`)
      .set(...authHeader(owner.accessToken))
      .send({ title: 'Unit One (revised)' })
    expect(update.status).toBe(200)
    expect(update.body.title).toBe('Unit One (revised)')
    expect(update.body.description).toBe('Intro material')

    // Clearing description to null is allowed by the schema
    const clearDesc = await supertest(server())
      .patch(`/api/v1/syllabus/units/${unitId}`)
      .set(...authHeader(owner.accessToken))
      .send({ description: null })
    expect(clearDesc.status).toBe(200)
    expect(clearDesc.body.description).toBeNull()

    // DELETE -> 204, then absent from the syllabus
    const del = await supertest(server())
      .delete(`/api/v1/syllabus/units/${unitId}`)
      .set(...authHeader(owner.accessToken))
    expect(del.status).toBe(204)

    const after = await supertest(server())
      .get(`/api/v1/classrooms/${classroomId}/syllabus`)
      .set(...authHeader(owner.accessToken))
    expect(after.status).toBe(200)
    expect(after.body.units).toHaveLength(0)
  })

  it('assigns sequential order when appending units', async () => {
    const owner = await registerAndLogin(app)
    const classroomId = await createClassroom(owner.accessToken)

    const orders: number[] = []
    for (let i = 0; i < 3; i++) {
      const res = await createUnit(owner.accessToken, classroomId, { title: `Unit ${i}` })
      expect(res.status).toBe(201)
      orders.push(res.body.order)
    }
    expect(orders).toEqual([0, 1, 2])
  })

  it('rejects a unit with an unknown field (strict schema -> 400)', async () => {
    const owner = await registerAndLogin(app)
    const classroomId = await createClassroom(owner.accessToken)

    const res = await createUnit(owner.accessToken, classroomId, {
      title: 'Bad Unit',
      order: 5, // not part of createUnitSchema; .strict() rejects it
    })
    expect(res.status).toBe(400)
  })

  it('rejects a unit with an empty title (400)', async () => {
    const owner = await registerAndLogin(app)
    const classroomId = await createClassroom(owner.accessToken)

    const res = await createUnit(owner.accessToken, classroomId, { title: '' })
    expect(res.status).toBe(400)
  })

  // ─── Topic CRUD + nesting ───────────────────────────────────────────────────

  it('creates, lists (nested under unit), updates and deletes a topic', async () => {
    const owner = await registerAndLogin(app)
    const classroomId = await createClassroom(owner.accessToken)
    const unitId: string = (await createUnit(owner.accessToken, classroomId, { title: 'Unit' }))
      .body.id

    // CREATE topic under the unit
    const create = await createTopic(owner.accessToken, unitId, {
      title: 'Topic One',
      description: 'Topic body',
    })
    expect(create.status).toBe(201)
    expect(create.body.title).toBe('Topic One')
    expect(create.body.description).toBe('Topic body')
    expect(create.body.unitId).toBe(unitId)
    expect(create.body.order).toBe(0)
    const topicId: string = create.body.id

    // NESTING: topic surfaces inside the parent unit's topics array
    const list = await supertest(server())
      .get(`/api/v1/classrooms/${classroomId}/syllabus`)
      .set(...authHeader(owner.accessToken))
    expect(list.status).toBe(200)
    expect(list.body.units).toHaveLength(1)
    expect(list.body.units[0].topics).toHaveLength(1)
    expect(list.body.units[0].topics[0].id).toBe(topicId)

    // UPDATE
    const update = await supertest(server())
      .patch(`/api/v1/syllabus/topics/${topicId}`)
      .set(...authHeader(owner.accessToken))
      .send({ title: 'Topic One (revised)' })
    expect(update.status).toBe(200)
    expect(update.body.title).toBe('Topic One (revised)')
    expect(update.body.description).toBe('Topic body')

    // DELETE topic -> 204, gone from the unit
    const del = await supertest(server())
      .delete(`/api/v1/syllabus/topics/${topicId}`)
      .set(...authHeader(owner.accessToken))
    expect(del.status).toBe(204)

    const after = await supertest(server())
      .get(`/api/v1/classrooms/${classroomId}/syllabus`)
      .set(...authHeader(owner.accessToken))
    expect(after.body.units[0].topics).toEqual([])
  })

  it('assigns sequential order when appending topics within a unit', async () => {
    const owner = await registerAndLogin(app)
    const classroomId = await createClassroom(owner.accessToken)
    const unitId: string = (await createUnit(owner.accessToken, classroomId, { title: 'Unit' }))
      .body.id

    const orders: number[] = []
    for (let i = 0; i < 3; i++) {
      const res = await createTopic(owner.accessToken, unitId, { title: `Topic ${i}` })
      expect(res.status).toBe(201)
      orders.push(res.body.order)
    }
    expect(orders).toEqual([0, 1, 2])
  })

  it('cascades topic deletion when the parent unit is deleted', async () => {
    const owner = await registerAndLogin(app)
    const classroomId = await createClassroom(owner.accessToken)
    const unitId: string = (await createUnit(owner.accessToken, classroomId, { title: 'Unit' }))
      .body.id
    const topicId: string = (await createTopic(owner.accessToken, unitId, { title: 'Topic' }))
      .body.id

    const del = await supertest(server())
      .delete(`/api/v1/syllabus/units/${unitId}`)
      .set(...authHeader(owner.accessToken))
    expect(del.status).toBe(204)

    const orphan = await prisma.syllabusTopic.findUnique({ where: { id: topicId } })
    expect(orphan).toBeNull()
  })

  // ─── Ownership / not-found ───────────────────────────────────────────────────

  it('returns 404 creating a unit under another teacher classroom', async () => {
    const owner = await registerAndLogin(app)
    const intruder = await registerAndLogin(app)
    const classroomId = await createClassroom(owner.accessToken)

    const res = await createUnit(intruder.accessToken, classroomId, { title: 'Hijacked' })
    expect(res.status).toBe(404)
  })

  it('hides another teacher unit/topic from update and delete (404)', async () => {
    const owner = await registerAndLogin(app)
    const intruder = await registerAndLogin(app)
    const classroomId = await createClassroom(owner.accessToken)
    const unitId: string = (await createUnit(owner.accessToken, classroomId, { title: 'Unit' }))
      .body.id
    const topicId: string = (await createTopic(owner.accessToken, unitId, { title: 'Topic' }))
      .body.id

    const updateUnit = await supertest(server())
      .patch(`/api/v1/syllabus/units/${unitId}`)
      .set(...authHeader(intruder.accessToken))
      .send({ title: 'Nope' })
    expect(updateUnit.status).toBe(404)

    const deleteUnit = await supertest(server())
      .delete(`/api/v1/syllabus/units/${unitId}`)
      .set(...authHeader(intruder.accessToken))
    expect(deleteUnit.status).toBe(404)

    const createTopicAsIntruder = await createTopic(intruder.accessToken, unitId, {
      title: 'Sneaky',
    })
    expect(createTopicAsIntruder.status).toBe(404)

    const updateTopic = await supertest(server())
      .patch(`/api/v1/syllabus/topics/${topicId}`)
      .set(...authHeader(intruder.accessToken))
      .send({ title: 'Nope' })
    expect(updateTopic.status).toBe(404)

    const deleteTopic = await supertest(server())
      .delete(`/api/v1/syllabus/topics/${topicId}`)
      .set(...authHeader(intruder.accessToken))
    expect(deleteTopic.status).toBe(404)

    // Owner's resources are untouched by the failed intruder writes.
    const owned = await supertest(server())
      .get(`/api/v1/classrooms/${classroomId}/syllabus`)
      .set(...authHeader(owner.accessToken))
    expect(owned.body.units[0].title).toBe('Unit')
    expect(owned.body.units[0].topics[0].title).toBe('Topic')
  })

  it('returns 404 for operations on a non-existent unit / topic', async () => {
    const owner = await registerAndLogin(app)

    const missingUnit = await supertest(server())
      .patch('/api/v1/syllabus/units/cl00000000000000000000000')
      .set(...authHeader(owner.accessToken))
      .send({ title: 'x' })
    expect(missingUnit.status).toBe(404)

    const missingTopic = await supertest(server())
      .delete('/api/v1/syllabus/topics/cl00000000000000000000000')
      .set(...authHeader(owner.accessToken))
    expect(missingTopic.status).toBe(404)
  })

  it('requires authentication (401 without a token)', async () => {
    const res = await supertest(server())
      .get('/api/v1/classrooms/cl00000000000000000000000/syllabus')
      .send()
    expect(res.status).toBe(401)
  })
})
