import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

describe('Syllabus — reorder + ownership (e2e)', () => {
  let app: NestFastifyApplication
  let prisma: PrismaService

  beforeAll(async () => {
    app = await createTestApp()
    prisma = app.get(PrismaService)
  })

  beforeEach(async () => {
    await prisma.syllabusTopic.deleteMany({})
    await prisma.syllabusUnit.deleteMany({})
    await prisma.classroom.deleteMany({})
    await purgeAuthState(app)
  })

  afterAll(async () => {
    await app.close()
  })

  async function setupClassroomWithUnits(): Promise<{
    accessToken: string
    classroomId: string
    unitIds: string[]
  }> {
    const owner = await registerAndLogin(app)
    const cls = await prisma.classroom.create({
      data: { teacherId: owner.userId, name: 'Class A', subject: 'Math' },
    })
    const headers = { Authorization: `Bearer ${owner.accessToken}` }
    const unitIds: string[] = []
    for (let i = 0; i < 3; i++) {
      const res = await supertest(app.getHttpServer())
        .post(`/api/v1/classrooms/${cls.id}/syllabus/units`)
        .set(headers)
        .send({ title: `Unit ${i}` })
      expect(res.status).toBe(201)
      unitIds.push(res.body.id)
    }
    return { accessToken: owner.accessToken, classroomId: cls.id, unitIds }
  }

  it('appends units in order and serves them via GET /classrooms/:id/syllabus', async () => {
    const { accessToken, classroomId, unitIds } = await setupClassroomWithUnits()
    const res = await supertest(app.getHttpServer())
      .get(`/api/v1/classrooms/${classroomId}/syllabus`)
      .set('Authorization', `Bearer ${accessToken}`)
    expect(res.status).toBe(200)
    expect((res.body.units as { id: string; order: number }[]).map((u) => u.id)).toEqual(unitIds)
    expect((res.body.units as { order: number }[]).map((u) => u.order)).toEqual([0, 1, 2])
  })

  it('PATCH /syllabus/units/reorder rewrites order transactionally', async () => {
    const { accessToken, classroomId, unitIds } = await setupClassroomWithUnits()
    const reversed = [...unitIds].reverse()

    const res = await supertest(app.getHttpServer())
      .patch('/api/v1/syllabus/units/reorder')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ classroomId, unitIds: reversed })
    expect(res.status).toBe(200)

    const after = await prisma.syllabusUnit.findMany({
      where: { classroomId },
      orderBy: { order: 'asc' },
      select: { id: true, order: true },
    })
    expect(after.map((u) => u.id)).toEqual(reversed)
    expect(after.map((u) => u.order)).toEqual([0, 1, 2])
  })

  it('rejects reorder with a missing id (400)', async () => {
    const { accessToken, classroomId, unitIds } = await setupClassroomWithUnits()
    const partial = unitIds.slice(0, 2)

    const res = await supertest(app.getHttpServer())
      .patch('/api/v1/syllabus/units/reorder')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ classroomId, unitIds: partial })
    expect(res.status).toBe(400)
  })

  it('rejects reorder with a duplicate id (400)', async () => {
    const { accessToken, classroomId, unitIds } = await setupClassroomWithUnits()
    const dup = [unitIds[0]!, unitIds[0]!, unitIds[1]!]

    const res = await supertest(app.getHttpServer())
      .patch('/api/v1/syllabus/units/reorder')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ classroomId, unitIds: dup })
    expect(res.status).toBe(400)
  })

  it('rejects cross-teacher access (404)', async () => {
    const { classroomId, unitIds } = await setupClassroomWithUnits()
    const intruder = await registerAndLogin(app, `intruder+${Date.now()}@test.local`)
    const res = await supertest(app.getHttpServer())
      .patch('/api/v1/syllabus/units/reorder')
      .set('Authorization', `Bearer ${intruder.accessToken}`)
      .send({ classroomId, unitIds: [...unitIds].reverse() })
    expect(res.status).toBe(404)
  })

  it('creates topics under a unit and reorders them', async () => {
    const { accessToken, unitIds } = await setupClassroomWithUnits()
    const unitId = unitIds[0]!
    const headers = { Authorization: `Bearer ${accessToken}` }

    const topicIds: string[] = []
    for (let i = 0; i < 3; i++) {
      const r = await supertest(app.getHttpServer())
        .post(`/api/v1/syllabus/units/${unitId}/topics`)
        .set(headers)
        .send({ title: `Topic ${i}` })
      expect(r.status).toBe(201)
      topicIds.push(r.body.id)
    }

    const reversed = [...topicIds].reverse()
    const reorder = await supertest(app.getHttpServer())
      .patch('/api/v1/syllabus/topics/reorder')
      .set(headers)
      .send({ unitId, topicIds: reversed })
    expect(reorder.status).toBe(200)

    const after = await prisma.syllabusTopic.findMany({
      where: { unitId },
      orderBy: { order: 'asc' },
      select: { id: true },
    })
    expect(after.map((t) => t.id)).toEqual(reversed)
  })
})
