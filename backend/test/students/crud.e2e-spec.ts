import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { resetDb } from '../helpers/test-db.js'
import { registerAndLogin, authHeader } from '../helpers/auth.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

const API = '/api/v1'

describe('Students — CRUD (e2e)', () => {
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

  /** Creates a classroom owned by the given user via the API and returns its id. */
  async function createClassroom(token: string, name = 'Math 101'): Promise<string> {
    const res = await supertest(app.getHttpServer())
      .post(`${API}/classrooms`)
      .set(...authHeader(token))
      .send({ name, subject: 'Math' })
    expect(res.status).toBe(201)
    expect(res.body.id).toBeTruthy()
    return res.body.id as string
  }

  /** Creates a student (optionally enrolled in a classroom) via the API and returns its id. */
  async function createStudent(token: string, body: Record<string, unknown>): Promise<{ id: string; status: number; body: any }> {
    const res = await supertest(app.getHttpServer())
      .post(`${API}/students`)
      .set(...authHeader(token))
      .send(body)
    return { id: res.body?.id, status: res.status, body: res.body }
  }

  describe('create / list / get / update / delete', () => {
    it('creates a student without a classroom and reflects fields', async () => {
      const teacher = await registerAndLogin(app)
      const res = await supertest(app.getHttpServer())
        .post(`${API}/students`)
        .set(...authHeader(teacher.accessToken))
        .send({ fullName: 'Alice Doe', email: 'alice@example.com' })

      expect(res.status).toBe(201)
      expect(res.body.id).toBeTruthy()
      expect(res.body.fullName).toBe('Alice Doe')
      expect(res.body.email).toBe('alice@example.com')
      expect(res.body.isActive).toBe(true)
    })

    it('creates a student enrolled into a classroom', async () => {
      const teacher = await registerAndLogin(app)
      const classroomId = await createClassroom(teacher.accessToken)

      const res = await supertest(app.getHttpServer())
        .post(`${API}/students`)
        .set(...authHeader(teacher.accessToken))
        .send({ fullName: 'Bob Enrolled', classroomId })
      expect(res.status).toBe(201)

      // The enrollment should exist and be active.
      const enrollment = await prisma.enrollment.findFirst({
        where: { classroomId, studentId: res.body.id },
      })
      expect(enrollment?.status).toBe('ACTIVE')

      // Filtering the list by classroom returns the enrolled student.
      const listed = await supertest(app.getHttpServer())
        .get(`${API}/students`)
        .query({ classroomId })
        .set(...authHeader(teacher.accessToken))
      expect(listed.status).toBe(200)
      expect(listed.body.data.map((s: { id: string }) => s.id)).toContain(res.body.id)
    })

    it('rejects an invalid create payload (400)', async () => {
      const teacher = await registerAndLogin(app)
      const res = await supertest(app.getHttpServer())
        .post(`${API}/students`)
        .set(...authHeader(teacher.accessToken))
        .send({ email: 'no-name@example.com' }) // missing required fullName
      expect(res.status).toBe(400)
    })

    it('lists only the calling teacher own students', async () => {
      const teacherA = await registerAndLogin(app)
      const teacherB = await registerAndLogin(app)
      const a = await createStudent(teacherA.accessToken, { fullName: 'A Student' })
      await createStudent(teacherB.accessToken, { fullName: 'B Student' })

      const list = await supertest(app.getHttpServer())
        .get(`${API}/students`)
        .set(...authHeader(teacherA.accessToken))
      expect(list.status).toBe(200)
      expect(Array.isArray(list.body.data)).toBe(true)
      const ids = list.body.data.map((s: { id: string }) => s.id)
      expect(ids).toContain(a.id)
      expect(list.body.data.every((s: { id: string }) => s.id === a.id)).toBe(true)
      expect(list.body.pageInfo).toHaveProperty('nextCursor')
    })

    it('supports a text search query', async () => {
      const teacher = await registerAndLogin(app)
      const target = await createStudent(teacher.accessToken, { fullName: 'Zaphod Beeblebrox' })
      await createStudent(teacher.accessToken, { fullName: 'Arthur Dent' })

      const res = await supertest(app.getHttpServer())
        .get(`${API}/students`)
        .query({ q: 'Zaphod' })
        .set(...authHeader(teacher.accessToken))
      expect(res.status).toBe(200)
      expect(res.body.data.map((s: { id: string }) => s.id)).toEqual([target.id])
    })

    it('gets a student by id', async () => {
      const teacher = await registerAndLogin(app)
      const created = await createStudent(teacher.accessToken, { fullName: 'Get Me' })

      const res = await supertest(app.getHttpServer())
        .get(`${API}/students/${created.id}`)
        .set(...authHeader(teacher.accessToken))
      expect(res.status).toBe(200)
      expect(res.body.id).toBe(created.id)
      expect(res.body.fullName).toBe('Get Me')
    })

    it('returns 404 for a non-existent student', async () => {
      const teacher = await registerAndLogin(app)
      const res = await supertest(app.getHttpServer())
        .get(`${API}/students/does-not-exist`)
        .set(...authHeader(teacher.accessToken))
      expect(res.status).toBe(404)
    })

    it('updates a student', async () => {
      const teacher = await registerAndLogin(app)
      const created = await createStudent(teacher.accessToken, { fullName: 'Old Name' })

      const res = await supertest(app.getHttpServer())
        .patch(`${API}/students/${created.id}`)
        .set(...authHeader(teacher.accessToken))
        .send({ fullName: 'New Name', isActive: false })
      expect(res.status).toBe(200)
      expect(res.body.fullName).toBe('New Name')
      expect(res.body.isActive).toBe(false)
    })

    it('soft-deletes a student (204) and removes it from the list', async () => {
      const teacher = await registerAndLogin(app)
      const created = await createStudent(teacher.accessToken, { fullName: 'Delete Me' })

      const del = await supertest(app.getHttpServer())
        .delete(`${API}/students/${created.id}`)
        .set(...authHeader(teacher.accessToken))
      expect(del.status).toBe(204)

      const list = await supertest(app.getHttpServer())
        .get(`${API}/students`)
        .set(...authHeader(teacher.accessToken))
      expect(list.body.data.map((s: { id: string }) => s.id)).not.toContain(created.id)

      // Soft delete: row remains with deletedAt set.
      const row = await prisma.student.findUnique({ where: { id: created.id } })
      expect(row?.deletedAt).not.toBeNull()
    })
  })

  describe('student notes', () => {
    it('creates and lists notes for an enrolled student', async () => {
      const teacher = await registerAndLogin(app)
      const classroomId = await createClassroom(teacher.accessToken)
      const student = await createStudent(teacher.accessToken, { fullName: 'Note Target', classroomId })

      const created = await supertest(app.getHttpServer())
        .post(`${API}/student-notes`)
        .set(...authHeader(teacher.accessToken))
        .send({ classroomId, studentId: student.id, category: 'ACADEMIC', body: 'Great progress in algebra.' })
      expect(created.status).toBe(201)
      expect(created.body.id).toBeTruthy()
      expect(created.body.body).toBe('Great progress in algebra.')
      expect(created.body.category).toBe('ACADEMIC')

      const list = await supertest(app.getHttpServer())
        .get(`${API}/students/${student.id}/notes`)
        .query({ classroomId })
        .set(...authHeader(teacher.accessToken))
      expect(list.status).toBe(200)
      expect(Array.isArray(list.body)).toBe(true)
      expect(list.body.map((n: { id: string }) => n.id)).toContain(created.body.id)
    })

    it('rejects a note for a student not enrolled in the classroom (404)', async () => {
      const teacher = await registerAndLogin(app)
      const classroomId = await createClassroom(teacher.accessToken)
      // Student created without enrollment in the classroom.
      const student = await createStudent(teacher.accessToken, { fullName: 'Unenrolled' })

      const res = await supertest(app.getHttpServer())
        .post(`${API}/student-notes`)
        .set(...authHeader(teacher.accessToken))
        .send({ classroomId, studentId: student.id, body: 'Should fail' })
      expect(res.status).toBe(404)
    })
  })

  describe('communication logs', () => {
    it('creates and lists communication logs for a student', async () => {
      const teacher = await registerAndLogin(app)
      const student = await createStudent(teacher.accessToken, { fullName: 'Comm Target' })

      const created = await supertest(app.getHttpServer())
        .post(`${API}/communication-logs`)
        .set(...authHeader(teacher.accessToken))
        .send({ studentId: student.id, channel: 'EMAIL', subject: 'Welcome', body: 'Reached out to parent.', actionItems: ['follow up'] })
      expect(created.status).toBe(201)
      expect(created.body.id).toBeTruthy()
      expect(created.body.channel).toBe('EMAIL')
      expect(created.body.body).toBe('Reached out to parent.')
      expect(created.body.studentId).toBe(student.id)

      const list = await supertest(app.getHttpServer())
        .get(`${API}/students/${student.id}/communication-logs`)
        .set(...authHeader(teacher.accessToken))
      expect(list.status).toBe(200)
      expect(Array.isArray(list.body)).toBe(true)
      expect(list.body.map((c: { id: string }) => c.id)).toContain(created.body.id)
    })
  })

  describe('ownership', () => {
    it("teacher A cannot get, update or delete teacher B's student", async () => {
      const teacherA = await registerAndLogin(app)
      const teacherB = await registerAndLogin(app)
      const bStudent = await createStudent(teacherB.accessToken, { fullName: 'B Only' })

      const get = await supertest(app.getHttpServer())
        .get(`${API}/students/${bStudent.id}`)
        .set(...authHeader(teacherA.accessToken))
      expect(get.status).toBe(403)

      const update = await supertest(app.getHttpServer())
        .patch(`${API}/students/${bStudent.id}`)
        .set(...authHeader(teacherA.accessToken))
        .send({ fullName: 'Hijacked' })
      expect(update.status).toBe(403)

      const del = await supertest(app.getHttpServer())
        .delete(`${API}/students/${bStudent.id}`)
        .set(...authHeader(teacherA.accessToken))
      expect(del.status).toBe(403)
    })

    it('requires authentication (401 without a token)', async () => {
      const res = await supertest(app.getHttpServer()).get(`${API}/students`)
      expect(res.status).toBe(401)
    })
  })
})
