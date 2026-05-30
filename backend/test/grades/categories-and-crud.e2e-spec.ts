import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { resetDb } from '../helpers/test-db.js'
import { registerAndLogin, authHeader } from '../helpers/auth.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

/**
 * Covers grades endpoints not exercised by bulk.e2e-spec.ts / change-log.e2e-spec.ts:
 *  - grade categories CRUD (classrooms controller: /classrooms/:id/grade-categories, /grade-categories/:id)
 *  - single grade create (upsert) / update / delete (grades controller)
 *  - gradebook fetch (/classrooms/:id/gradebook)
 *  - auth/ownership negatives
 *
 * Prerequisites (classroom + assignment + student) are created through the API where
 * practical; the student-create endpoint also enrols when given a classroomId.
 */
describe('Grades categories & CRUD (e2e)', () => {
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

  const http = () => supertest(app.getHttpServer())

  /** Creates a classroom, an enrolled student, and a published assignment for `user`. */
  async function setupClassroom(token: string, maxScore = 100) {
    const classroomRes = await http()
      .post('/api/v1/classrooms')
      .set(...authHeader(token))
      .send({ name: '5A', subject: 'Math' })
    expect(classroomRes.status).toBe(201)
    const classroomId: string = classroomRes.body.id

    const studentRes = await http()
      .post('/api/v1/students')
      .set(...authHeader(token))
      .send({ fullName: 'Aliya Karimova', classroomId })
    expect(studentRes.status).toBe(201)
    const studentId: string = studentRes.body.id

    const assignmentRes = await http()
      .post(`/api/v1/classrooms/${classroomId}/assignments`)
      .set(...authHeader(token))
      .send({ title: 'Quiz 1', type: 'QUIZ', maxScore })
    expect(assignmentRes.status).toBe(201)
    const assignmentId: string = assignmentRes.body.id

    return { classroomId, studentId, assignmentId }
  }

  describe('grade categories CRUD', () => {
    it('creates, lists, updates and deletes a grade category', async () => {
      const user = await registerAndLogin(app)
      const classroomRes = await http()
        .post('/api/v1/classrooms')
        .set(...authHeader(user.accessToken))
        .send({ name: '6B', subject: 'Science' })
      expect(classroomRes.status).toBe(201)
      const classroomId: string = classroomRes.body.id

      // create
      const createRes = await http()
        .post(`/api/v1/classrooms/${classroomId}/grade-categories`)
        .set(...authHeader(user.accessToken))
        .send({ name: 'Exams', weight: 40, dropLowest: 1, color: '#ff0000' })
      expect(createRes.status).toBe(201)
      expect(createRes.body).toMatchObject({
        classroomId,
        name: 'Exams',
        weight: 40,
        dropLowest: 1,
        color: '#ff0000',
        assignmentCount: 0,
      })
      const categoryId: string = createRes.body.id
      expect(categoryId).toBeTruthy()

      // list
      const listRes = await http()
        .get(`/api/v1/classrooms/${classroomId}/grade-categories`)
        .set(...authHeader(user.accessToken))
      expect(listRes.status).toBe(200)
      expect(Array.isArray(listRes.body)).toBe(true)
      expect(listRes.body).toHaveLength(1)
      expect(listRes.body[0].id).toBe(categoryId)

      // update
      const updateRes = await http()
        .patch(`/api/v1/grade-categories/${categoryId}`)
        .set(...authHeader(user.accessToken))
        .send({ name: 'Final Exams', weight: 60 })
      expect(updateRes.status).toBe(200)
      expect(updateRes.body).toMatchObject({
        id: categoryId,
        name: 'Final Exams',
        weight: 60,
        dropLowest: 1, // unchanged
      })

      // delete
      const deleteRes = await http()
        .delete(`/api/v1/grade-categories/${categoryId}`)
        .set(...authHeader(user.accessToken))
      expect(deleteRes.status).toBe(204)

      const afterRes = await http()
        .get(`/api/v1/classrooms/${classroomId}/grade-categories`)
        .set(...authHeader(user.accessToken))
      expect(afterRes.status).toBe(200)
      expect(afterRes.body).toHaveLength(0)
    })

    it('rejects an invalid category payload with 400', async () => {
      const user = await registerAndLogin(app)
      const classroomRes = await http()
        .post('/api/v1/classrooms')
        .set(...authHeader(user.accessToken))
        .send({ name: '7C', subject: 'History' })
      const classroomId: string = classroomRes.body.id

      const res = await http()
        .post(`/api/v1/classrooms/${classroomId}/grade-categories`)
        .set(...authHeader(user.accessToken))
        .send({ name: 'Bad', weight: 0 }) // weight must be positive
      expect(res.status).toBe(400)
    })

    it("returns 404/403 when another teacher updates a category they don't own", async () => {
      const owner = await registerAndLogin(app)
      const classroomRes = await http()
        .post('/api/v1/classrooms')
        .set(...authHeader(owner.accessToken))
        .send({ name: '8A', subject: 'Math' })
      const classroomId: string = classroomRes.body.id
      const createRes = await http()
        .post(`/api/v1/classrooms/${classroomId}/grade-categories`)
        .set(...authHeader(owner.accessToken))
        .send({ name: 'Homework', weight: 20 })
      const categoryId: string = createRes.body.id

      const intruder = await registerAndLogin(app)
      const res = await http()
        .patch(`/api/v1/grade-categories/${categoryId}`)
        .set(...authHeader(intruder.accessToken))
        .send({ name: 'Hijacked' })
      expect([403, 404]).toContain(res.status)
    })
  })

  describe('single grade create / update / delete', () => {
    it('creates a grade, then updates it via the same upsert endpoint', async () => {
      const user = await registerAndLogin(app)
      const { studentId, assignmentId } = await setupClassroom(user.accessToken, 100)

      // create
      const createRes = await http()
        .post('/api/v1/grades')
        .set(...authHeader(user.accessToken))
        .send({ assignmentId, studentId, score: 85, feedback: 'Nice work' })
      expect(createRes.status).toBe(201)
      expect(createRes.body).toMatchObject({ assignmentId, studentId, score: 85, feedback: 'Nice work' })
      const gradeId: string = createRes.body.id
      expect(gradeId).toBeTruthy()

      // re-posting upserts (same student+assignment) and records a change log
      const upsertRes = await http()
        .post('/api/v1/grades')
        .set(...authHeader(user.accessToken))
        .send({ assignmentId, studentId, score: 90 })
      expect(upsertRes.status).toBe(201)
      expect(upsertRes.body.id).toBe(gradeId)
      expect(upsertRes.body.score).toBe(90)
      expect(upsertRes.body.feedback).toBeNull()

      const logs = await prisma.gradeChangeLog.findMany({ where: { gradeId } })
      expect(logs).toHaveLength(1)
      expect(logs[0]?.oldScore).toBe(85)
      expect(logs[0]?.newScore).toBe(90)
    })

    it('updates an existing grade with a reason', async () => {
      const user = await registerAndLogin(app)
      const { studentId, assignmentId } = await setupClassroom(user.accessToken, 100)
      const createRes = await http()
        .post('/api/v1/grades')
        .set(...authHeader(user.accessToken))
        .send({ assignmentId, studentId, score: 70 })
      const gradeId: string = createRes.body.id

      const res = await http()
        .patch(`/api/v1/grades/${gradeId}`)
        .set(...authHeader(user.accessToken))
        .send({ score: 75, feedback: 'regraded', reason: 'CORRECTION' })
      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({ id: gradeId, score: 75, feedback: 'regraded' })

      const logs = await prisma.gradeChangeLog.findMany({ where: { gradeId } })
      expect(logs).toHaveLength(1)
      expect(logs[0]?.reason).toBe('CORRECTION')
    })

    it('rejects a score above the assignment maxScore with 400', async () => {
      const user = await registerAndLogin(app)
      const { studentId, assignmentId } = await setupClassroom(user.accessToken, 20)
      const res = await http()
        .post('/api/v1/grades')
        .set(...authHeader(user.accessToken))
        .send({ assignmentId, studentId, score: 21 })
      expect(res.status).toBe(400)
      expect(JSON.stringify(res.body)).toContain('maxScore')
    })

    it('logs an UPSERT only when overwriting, and hard-deletes the grade (204), cascading its change log', async () => {
      const user = await registerAndLogin(app)
      const { studentId, assignmentId } = await setupClassroom(user.accessToken, 100)

      // First write creates a fresh grade — no change-log entry yet.
      const createRes = await http()
        .post('/api/v1/grades')
        .set(...authHeader(user.accessToken))
        .send({ assignmentId, studentId, score: 50 })
      const gradeId: string = createRes.body.id
      expect(await prisma.gradeChangeLog.findMany({ where: { gradeId } })).toHaveLength(0)

      // Re-POSTing the same student/assignment overwrites and records an UPSERT.
      await http()
        .post('/api/v1/grades')
        .set(...authHeader(user.accessToken))
        .send({ assignmentId, studentId, score: 60 })
      const beforeLogs = await prisma.gradeChangeLog.findMany({ where: { gradeId } })
      expect(beforeLogs.some((l) => l.reason === 'UPSERT' && l.newScore === 60)).toBe(true)

      const res = await http()
        .delete(`/api/v1/grades/${gradeId}`)
        .set(...authHeader(user.accessToken))
      expect(res.status).toBe(204)

      // The grade is hard-deleted; GradeChangeLog FKs it with onDelete: Cascade,
      // so the delete removes the grade's change-log history along with it.
      const remaining = await prisma.grade.findUnique({ where: { id: gradeId } })
      expect(remaining).toBeNull()
      const afterLogs = await prisma.gradeChangeLog.findMany({ where: { gradeId } })
      expect(afterLogs).toHaveLength(0)
    })

    it('returns 404 when creating a grade for a non-existent assignment', async () => {
      const user = await registerAndLogin(app)
      const { studentId } = await setupClassroom(user.accessToken, 100)
      const res = await http()
        .post('/api/v1/grades')
        .set(...authHeader(user.accessToken))
        .send({ assignmentId: 'nonexistent-assignment-id', studentId, score: 10 })
      expect(res.status).toBe(404)
    })

    it("forbids another teacher from updating a grade they don't own", async () => {
      const owner = await registerAndLogin(app)
      const { studentId, assignmentId } = await setupClassroom(owner.accessToken, 100)
      const createRes = await http()
        .post('/api/v1/grades')
        .set(...authHeader(owner.accessToken))
        .send({ assignmentId, studentId, score: 60 })
      const gradeId: string = createRes.body.id

      const intruder = await registerAndLogin(app)
      const res = await http()
        .patch(`/api/v1/grades/${gradeId}`)
        .set(...authHeader(intruder.accessToken))
        .send({ score: 99, reason: 'OTHER' })
      expect([403, 404]).toContain(res.status)
    })
  })

  describe('gradebook fetch', () => {
    it('returns students, assignments and grades for a classroom', async () => {
      const user = await registerAndLogin(app)
      const { classroomId, studentId, assignmentId } = await setupClassroom(user.accessToken, 100)
      await http()
        .post('/api/v1/grades')
        .set(...authHeader(user.accessToken))
        .send({ assignmentId, studentId, score: 88 })

      const res = await http()
        .get(`/api/v1/classrooms/${classroomId}/gradebook`)
        .set(...authHeader(user.accessToken))
      expect(res.status).toBe(200)
      expect(res.body.students.map((s: { id: string }) => s.id)).toContain(studentId)
      expect(res.body.assignments.map((a: { id: string }) => a.id)).toContain(assignmentId)
      const cell = res.body.grades.find((g: { studentId: string; assignmentId: string }) => g.studentId === studentId && g.assignmentId === assignmentId)
      expect(cell?.score).toBe(88)
      expect(res.body.pageInfo).toHaveProperty('nextCursor')
    })

    it('filters the gradebook by studentId and assignmentId', async () => {
      const user = await registerAndLogin(app)
      const { classroomId, studentId, assignmentId } = await setupClassroom(user.accessToken, 100)
      await http()
        .post('/api/v1/grades')
        .set(...authHeader(user.accessToken))
        .send({ assignmentId, studentId, score: 42 })

      const res = await http()
        .get(`/api/v1/classrooms/${classroomId}/gradebook`)
        .query({ studentId, assignmentId })
        .set(...authHeader(user.accessToken))
      expect(res.status).toBe(200)
      expect(res.body.students).toHaveLength(1)
      expect(res.body.students[0].id).toBe(studentId)
      expect(res.body.assignments).toHaveLength(1)
      expect(res.body.assignments[0].id).toBe(assignmentId)
    })

    it("forbids fetching another teacher's gradebook", async () => {
      const owner = await registerAndLogin(app)
      const { classroomId } = await setupClassroom(owner.accessToken, 100)

      const intruder = await registerAndLogin(app)
      const res = await http()
        .get(`/api/v1/classrooms/${classroomId}/gradebook`)
        .set(...authHeader(intruder.accessToken))
      expect([403, 404]).toContain(res.status)
    })

    it('rejects unauthenticated gradebook requests with 401', async () => {
      const user = await registerAndLogin(app)
      const { classroomId } = await setupClassroom(user.accessToken, 100)
      const res = await http().get(`/api/v1/classrooms/${classroomId}/gradebook`)
      expect(res.status).toBe(401)
    })
  })
})
