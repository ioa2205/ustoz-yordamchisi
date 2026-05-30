import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { resetDb } from '../helpers/test-db.js'
import { registerAndLogin, authHeader } from '../helpers/auth.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

const API = '/api/v1'

/**
 * Depth coverage for StudentsController routes NOT exercised by crud.e2e-spec.ts:
 *  - POST students/bulk            (multi-row enroll, partial-failure handling)
 *  - POST students/import          (CSV import enqueue → 202)
 *  - GET  students/:id/standards   (standards mastery, empty + populated)
 *  - PATCH/DELETE student-notes/:id (pin/visibility + category/body variants, delete)
 *  - PATCH/DELETE communication-logs/:id
 *  - GET/POST/PATCH/DELETE learning goals + suggest (AI enqueue → 202)
 * Plus auth/ownership negatives for the above.
 */
describe('Students — depth (e2e)', () => {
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

  async function createClassroom(token: string, name = 'Math 101'): Promise<string> {
    const res = await supertest(app.getHttpServer())
      .post(`${API}/classrooms`)
      .set(...authHeader(token))
      .send({ name, subject: 'Math' })
    expect(res.status).toBe(201)
    return res.body.id as string
  }

  /** Creates a student via the API (optionally enrolled) and returns its id. */
  async function createStudent(token: string, body: Record<string, unknown>): Promise<string> {
    const res = await supertest(app.getHttpServer())
      .post(`${API}/students`)
      .set(...authHeader(token))
      .send(body)
    expect(res.status).toBe(201)
    return res.body.id as string
  }

  async function createNote(token: string, classroomId: string, studentId: string, body: Record<string, unknown>) {
    const res = await supertest(app.getHttpServer())
      .post(`${API}/student-notes`)
      .set(...authHeader(token))
      .send({ classroomId, studentId, body: 'note body', ...body })
    expect(res.status).toBe(201)
    return res.body as { id: string; category: string; isPrivate: boolean; body: string }
  }

  // ── Bulk create / enroll ──────────────────────────────────────────────────
  describe('POST /students/bulk', () => {
    it('creates and enrolls multiple students into a classroom', async () => {
      const teacher = await registerAndLogin(app)
      const classroomId = await createClassroom(teacher.accessToken)

      const res = await supertest(app.getHttpServer())
        .post(`${API}/students/bulk`)
        .set(...authHeader(teacher.accessToken))
        .send({
          classroomId,
          students: [{ fullName: 'Bulk One' }, { fullName: 'Bulk Two', email: 'bulk2@example.com' }],
        })
      expect(res.status).toBe(201)
      expect(Array.isArray(res.body.ok)).toBe(true)
      expect(Array.isArray(res.body.failed)).toBe(true)
      expect(res.body.ok).toHaveLength(2)
      expect(res.body.failed).toHaveLength(0)
      expect(res.body.ok.map((s: { fullName: string }) => s.fullName).sort()).toEqual(['Bulk One', 'Bulk Two'])

      // Both rows are actively enrolled in the target classroom.
      const enrollments = await prisma.enrollment.findMany({ where: { classroomId, status: 'ACTIVE' } })
      expect(enrollments).toHaveLength(2)

      // And they surface when listing students filtered by classroom.
      const listed = await supertest(app.getHttpServer())
        .get(`${API}/students`)
        .query({ classroomId })
        .set(...authHeader(teacher.accessToken))
      expect(listed.status).toBe(200)
      expect(listed.body.data).toHaveLength(2)
    })

    it('rejects an empty students array (400)', async () => {
      const teacher = await registerAndLogin(app)
      const classroomId = await createClassroom(teacher.accessToken)

      const res = await supertest(app.getHttpServer())
        .post(`${API}/students/bulk`)
        .set(...authHeader(teacher.accessToken))
        .send({ classroomId, students: [] })
      expect(res.status).toBe(400)
    })

    it("forbids bulk-enrolling into another teacher's classroom (403)", async () => {
      const teacherA = await registerAndLogin(app)
      const teacherB = await registerAndLogin(app)
      const bClassroom = await createClassroom(teacherB.accessToken, 'B Room')

      const res = await supertest(app.getHttpServer())
        .post(`${API}/students/bulk`)
        .set(...authHeader(teacherA.accessToken))
        .send({ classroomId: bClassroom, students: [{ fullName: 'Intruder' }] })
      expect(res.status).toBe(403)
    })
  })

  // ── CSV import (async enqueue) ──────────────────────────────────────────────
  describe('POST /students/import', () => {
    it('accepts an import request and enqueues a job (202)', async () => {
      const teacher = await registerAndLogin(app)
      const classroomId = await createClassroom(teacher.accessToken)

      const res = await supertest(app.getHttpServer())
        .post(`${API}/students/import`)
        .query({ classroomId })
        .set(...authHeader(teacher.accessToken))
        .send()
      expect(res.status).toBe(202)
      expect(res.body.status).toBe('queued')
      expect(typeof res.body.jobId).toBe('string')
      expect(typeof res.body.requestId).toBe('string')
    })

    it("forbids importing into another teacher's classroom (403)", async () => {
      const teacherA = await registerAndLogin(app)
      const teacherB = await registerAndLogin(app)
      const bClassroom = await createClassroom(teacherB.accessToken, 'B Room')

      const res = await supertest(app.getHttpServer())
        .post(`${API}/students/import`)
        .query({ classroomId: bClassroom })
        .set(...authHeader(teacherA.accessToken))
        .send()
      expect(res.status).toBe(403)
    })
  })

  // ── Standards mastery ───────────────────────────────────────────────────────
  describe('GET /students/:id/standards', () => {
    it('returns an empty standards list for a fresh student', async () => {
      const teacher = await registerAndLogin(app)
      const studentId = await createStudent(teacher.accessToken, { fullName: 'No Standards' })

      const res = await supertest(app.getHttpServer())
        .get(`${API}/students/${studentId}/standards`)
        .set(...authHeader(teacher.accessToken))
      expect(res.status).toBe(200)
      expect(res.body.studentId).toBe(studentId)
      expect(res.body.standards).toEqual([])
    })

    it('returns standard mastery rows with the linked standard metadata', async () => {
      const teacher = await registerAndLogin(app)
      const classroomId = await createClassroom(teacher.accessToken)
      const studentId = await createStudent(teacher.accessToken, { fullName: 'Mastery Target', classroomId })

      const standard = await prisma.learningStandard.create({
        data: { classroomId, code: 'CCSS.5.NF.1', title: 'Add fractions', description: 'Unlike denominators' },
      })
      await prisma.standardMastery.create({
        data: { studentId, standardId: standard.id, level: 'PROFICIENT' },
      })

      const res = await supertest(app.getHttpServer())
        .get(`${API}/students/${studentId}/standards`)
        .set(...authHeader(teacher.accessToken))
      expect(res.status).toBe(200)
      expect(res.body.standards).toHaveLength(1)
      const row = res.body.standards[0]
      expect(row.standardId).toBe(standard.id)
      expect(row.code).toBe('CCSS.5.NF.1')
      expect(row.title).toBe('Add fractions')
      expect(row.level).toBe('PROFICIENT')
    })

    it("forbids reading another teacher's student standards (403)", async () => {
      const teacherA = await registerAndLogin(app)
      const teacherB = await registerAndLogin(app)
      const bStudent = await createStudent(teacherB.accessToken, { fullName: 'B Student' })

      const res = await supertest(app.getHttpServer())
        .get(`${API}/students/${bStudent}/standards`)
        .set(...authHeader(teacherA.accessToken))
      expect(res.status).toBe(403)
    })
  })

  // ── Notes: pinning/visibility + update/delete ────────────────────────────────
  describe('student-notes update & delete', () => {
    it('creates a private behavioral note and reflects visibility flags', async () => {
      const teacher = await registerAndLogin(app)
      const classroomId = await createClassroom(teacher.accessToken)
      const studentId = await createStudent(teacher.accessToken, { fullName: 'Note Target', classroomId })

      const note = await createNote(teacher.accessToken, classroomId, studentId, {
        category: 'BEHAVIORAL',
        isPrivate: true,
        body: 'Disrupted class twice.',
      })
      expect(note.category).toBe('BEHAVIORAL')
      expect(note.isPrivate).toBe(true)
    })

    it('updates a note category, body and visibility', async () => {
      const teacher = await registerAndLogin(app)
      const classroomId = await createClassroom(teacher.accessToken)
      const studentId = await createStudent(teacher.accessToken, { fullName: 'Note Target', classroomId })
      const note = await createNote(teacher.accessToken, classroomId, studentId, { category: 'GENERAL', isPrivate: false })

      const res = await supertest(app.getHttpServer())
        .patch(`${API}/student-notes/${note.id}`)
        .set(...authHeader(teacher.accessToken))
        .send({ category: 'POSITIVE', body: 'Turned things around.', isPrivate: true })
      expect(res.status).toBe(200)
      expect(res.body.id).toBe(note.id)
      expect(res.body.category).toBe('POSITIVE')
      expect(res.body.body).toBe('Turned things around.')
      expect(res.body.isPrivate).toBe(true)
      // Serializer preserves the parent linkage.
      expect(res.body.studentId).toBe(studentId)
      expect(res.body.classroomId).toBe(classroomId)
    })

    it('deletes a note (204) and removes it from the list', async () => {
      const teacher = await registerAndLogin(app)
      const classroomId = await createClassroom(teacher.accessToken)
      const studentId = await createStudent(teacher.accessToken, { fullName: 'Note Target', classroomId })
      const note = await createNote(teacher.accessToken, classroomId, studentId, {})

      const del = await supertest(app.getHttpServer())
        .delete(`${API}/student-notes/${note.id}`)
        .set(...authHeader(teacher.accessToken))
      expect(del.status).toBe(204)

      const list = await supertest(app.getHttpServer())
        .get(`${API}/students/${studentId}/notes`)
        .query({ classroomId })
        .set(...authHeader(teacher.accessToken))
      expect(list.status).toBe(200)
      expect(list.body.map((n: { id: string }) => n.id)).not.toContain(note.id)
    })

    it('returns 404 when updating a non-existent note', async () => {
      const teacher = await registerAndLogin(app)
      const res = await supertest(app.getHttpServer())
        .patch(`${API}/student-notes/does-not-exist`)
        .set(...authHeader(teacher.accessToken))
        .send({ body: 'ghost' })
      expect(res.status).toBe(404)
    })

    it("forbids updating another teacher's note (403)", async () => {
      const teacherA = await registerAndLogin(app)
      const teacherB = await registerAndLogin(app)
      const bClassroom = await createClassroom(teacherB.accessToken, 'B Room')
      const bStudent = await createStudent(teacherB.accessToken, { fullName: 'B Student', classroomId: bClassroom })
      const bNote = await createNote(teacherB.accessToken, bClassroom, bStudent, {})

      const res = await supertest(app.getHttpServer())
        .patch(`${API}/student-notes/${bNote.id}`)
        .set(...authHeader(teacherA.accessToken))
        .send({ body: 'hijack' })
      expect(res.status).toBe(403)
    })
  })

  // ── Communication logs: update & delete ──────────────────────────────────────
  describe('communication-logs update & delete', () => {
    async function createLog(token: string, studentId: string) {
      const res = await supertest(app.getHttpServer())
        .post(`${API}/communication-logs`)
        .set(...authHeader(token))
        .send({ studentId, channel: 'PHONE', subject: 'Initial', body: 'Called parent.' })
      expect(res.status).toBe(201)
      return res.body as { id: string }
    }

    it('updates a communication log channel and body', async () => {
      const teacher = await registerAndLogin(app)
      const studentId = await createStudent(teacher.accessToken, { fullName: 'Comm Target' })
      const log = await createLog(teacher.accessToken, studentId)

      const res = await supertest(app.getHttpServer())
        .patch(`${API}/communication-logs/${log.id}`)
        .set(...authHeader(teacher.accessToken))
        .send({ channel: 'EMAIL', body: 'Followed up via email.', subject: 'Follow-up' })
      expect(res.status).toBe(200)
      expect(res.body.id).toBe(log.id)
      expect(res.body.channel).toBe('EMAIL')
      expect(res.body.body).toBe('Followed up via email.')
      expect(res.body.subject).toBe('Follow-up')
    })

    it('deletes a communication log (204)', async () => {
      const teacher = await registerAndLogin(app)
      const studentId = await createStudent(teacher.accessToken, { fullName: 'Comm Target' })
      const log = await createLog(teacher.accessToken, studentId)

      const del = await supertest(app.getHttpServer())
        .delete(`${API}/communication-logs/${log.id}`)
        .set(...authHeader(teacher.accessToken))
      expect(del.status).toBe(204)

      const list = await supertest(app.getHttpServer())
        .get(`${API}/students/${studentId}/communication-logs`)
        .set(...authHeader(teacher.accessToken))
      expect(list.body.map((c: { id: string }) => c.id)).not.toContain(log.id)
    })

    it('returns 404 when deleting a non-existent communication log', async () => {
      const teacher = await registerAndLogin(app)
      const res = await supertest(app.getHttpServer())
        .delete(`${API}/communication-logs/does-not-exist`)
        .set(...authHeader(teacher.accessToken))
      expect(res.status).toBe(404)
    })

    it("forbids deleting another teacher's communication log (403)", async () => {
      const teacherA = await registerAndLogin(app)
      const teacherB = await registerAndLogin(app)
      const bStudent = await createStudent(teacherB.accessToken, { fullName: 'B Student' })
      const bLog = await createLog(teacherB.accessToken, bStudent)

      const res = await supertest(app.getHttpServer())
        .delete(`${API}/communication-logs/${bLog.id}`)
        .set(...authHeader(teacherA.accessToken))
      expect(res.status).toBe(403)
    })
  })

  // ── Learning goals (CRUD + AI suggest) ────────────────────────────────────────
  describe('learning goals', () => {
    async function createGoal(token: string, studentId: string, classroomId: string, overrides: Record<string, unknown> = {}) {
      const res = await supertest(app.getHttpServer())
        .post(`${API}/students/${studentId}/learning-goals`)
        .set(...authHeader(token))
        .send({ classroomId, title: 'Master fractions', ...overrides })
      return res
    }

    it('creates, lists, updates and deletes a learning goal for an enrolled student', async () => {
      const teacher = await registerAndLogin(app)
      const classroomId = await createClassroom(teacher.accessToken)
      const studentId = await createStudent(teacher.accessToken, { fullName: 'Goal Target', classroomId })

      const created = await createGoal(teacher.accessToken, studentId, classroomId, {
        description: 'Reach proficiency',
        progressPercentage: 10,
      })
      expect(created.status).toBe(201)
      expect(created.body.id).toBeTruthy()
      expect(created.body.title).toBe('Master fractions')
      expect(created.body.status).toBe('ACTIVE')
      expect(created.body.progressPercentage).toBe(10)
      expect(created.body.studentId).toBe(studentId)

      const list = await supertest(app.getHttpServer())
        .get(`${API}/students/${studentId}/learning-goals`)
        .set(...authHeader(teacher.accessToken))
      expect(list.status).toBe(200)
      expect(list.body.map((g: { id: string }) => g.id)).toContain(created.body.id)

      const updated = await supertest(app.getHttpServer())
        .patch(`${API}/learning-goals/${created.body.id}`)
        .set(...authHeader(teacher.accessToken))
        .send({ progressPercentage: 100, status: 'ACHIEVED' })
      expect(updated.status).toBe(200)
      expect(updated.body.progressPercentage).toBe(100)
      expect(updated.body.status).toBe('ACHIEVED')

      const del = await supertest(app.getHttpServer())
        .delete(`${API}/learning-goals/${created.body.id}`)
        .set(...authHeader(teacher.accessToken))
      expect(del.status).toBe(204)

      const afterDelete = await supertest(app.getHttpServer())
        .get(`${API}/students/${studentId}/learning-goals`)
        .set(...authHeader(teacher.accessToken))
      expect(afterDelete.body.map((g: { id: string }) => g.id)).not.toContain(created.body.id)
    })

    it('rejects creating a goal for a student not enrolled in the classroom (404)', async () => {
      const teacher = await registerAndLogin(app)
      const classroomId = await createClassroom(teacher.accessToken)
      // Student exists but is NOT enrolled in classroomId.
      const studentId = await createStudent(teacher.accessToken, { fullName: 'Unenrolled' })

      const res = await createGoal(teacher.accessToken, studentId, classroomId)
      expect(res.status).toBe(404)
    })

    it('rejects an invalid goal payload (400)', async () => {
      const teacher = await registerAndLogin(app)
      const classroomId = await createClassroom(teacher.accessToken)
      const studentId = await createStudent(teacher.accessToken, { fullName: 'Goal Target', classroomId })

      const res = await createGoal(teacher.accessToken, studentId, classroomId, { progressPercentage: 150 })
      expect(res.status).toBe(400)
    })

    it("forbids creating a goal for another teacher's student (403)", async () => {
      const teacherA = await registerAndLogin(app)
      const teacherB = await registerAndLogin(app)
      const bClassroom = await createClassroom(teacherB.accessToken, 'B Room')
      const bStudent = await createStudent(teacherB.accessToken, { fullName: 'B Student', classroomId: bClassroom })

      const res = await createGoal(teacherA.accessToken, bStudent, bClassroom)
      expect(res.status).toBe(403)
    })

    it('returns 404 when updating a non-existent goal', async () => {
      const teacher = await registerAndLogin(app)
      const res = await supertest(app.getHttpServer())
        .patch(`${API}/learning-goals/does-not-exist`)
        .set(...authHeader(teacher.accessToken))
        .send({ status: 'ABANDONED' })
      expect(res.status).toBe(404)
    })

    it('enqueues an AI goal suggestion (202)', async () => {
      const teacher = await registerAndLogin(app)
      const studentId = await createStudent(teacher.accessToken, { fullName: 'Suggest Target' })

      const res = await supertest(app.getHttpServer())
        .post(`${API}/students/${studentId}/learning-goals/suggest`)
        .set(...authHeader(teacher.accessToken))
        .send()
      expect(res.status).toBe(202)
      expect(res.body.status).toBe('queued')
      expect(typeof res.body.jobId).toBe('string')
    })

    it("forbids suggesting goals for another teacher's student (403)", async () => {
      const teacherA = await registerAndLogin(app)
      const teacherB = await registerAndLogin(app)
      const bStudent = await createStudent(teacherB.accessToken, { fullName: 'B Student' })

      const res = await supertest(app.getHttpServer())
        .post(`${API}/students/${bStudent}/learning-goals/suggest`)
        .set(...authHeader(teacherA.accessToken))
        .send()
      expect(res.status).toBe(403)
    })
  })
})
