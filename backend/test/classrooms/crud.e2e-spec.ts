import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin, type RegisteredUser } from '../helpers/auth.helpers.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

describe('Classrooms — CRUD, enrollment & sub-resources (e2e)', () => {
  let app: NestFastifyApplication
  let prisma: PrismaService

  beforeAll(async () => {
    app = await createTestApp()
    prisma = app.get(PrismaService)
  })

  beforeEach(async () => {
    // Dependent rows cascade from Classroom/Student, but clear explicitly to keep
    // each test isolated regardless of what other suites leave behind.
    await prisma.classroom.deleteMany({})
    await prisma.student.deleteMany({})
    await purgeAuthState(app)
  })

  afterAll(async () => {
    await app.close()
  })

  const auth = (token: string): [string, string] => ['Authorization', `Bearer ${token}`]

  function createClassroom(token: string, overrides: Record<string, unknown> = {}) {
    return supertest(app.getHttpServer())
      .post('/api/v1/classrooms')
      .set(...auth(token))
      .send({ name: 'Algebra I', subject: 'Math', ...overrides })
  }

  /** Students are owned via Student.createdById; the classrooms controller has no
   *  create-student route, so we seed students directly for the owning teacher. */
  async function seedStudent(owner: RegisteredUser, fullName: string) {
    return prisma.student.create({
      data: { createdById: owner.userId, fullName },
    })
  }

  it('creates, gets, updates, archives/unarchives and soft-deletes a classroom', async () => {
    const owner = await registerAndLogin(app)

    // CREATE
    const create = await createClassroom(owner.accessToken, {
      gradeLevel: '9',
      academicYear: '2025-2026',
    })
    expect(create.status).toBe(201)
    const id: string = create.body.id
    expect(create.body.name).toBe('Algebra I')
    expect(create.body.subject).toBe('Math')
    expect(create.body.gradeLevel).toBe('9')
    expect(create.body.teacherId).toBe(owner.userId)
    expect(create.body.isActive).toBe(true)
    expect(create.body.isArchived).toBe(false)
    expect(create.body.studentCount).toBe(0)

    // GET (includes students roster)
    const get = await supertest(app.getHttpServer())
      .get(`/api/v1/classrooms/${id}`)
      .set(...auth(owner.accessToken))
    expect(get.status).toBe(200)
    expect(get.body.id).toBe(id)
    expect(get.body.students).toEqual([])

    // UPDATE
    const patch = await supertest(app.getHttpServer())
      .patch(`/api/v1/classrooms/${id}`)
      .set(...auth(owner.accessToken))
      .send({ name: 'Algebra II', subject: 'Mathematics' })
    expect(patch.status).toBe(200)
    expect(patch.body.name).toBe('Algebra II')
    expect(patch.body.subject).toBe('Mathematics')

    // ARCHIVE
    const archive = await supertest(app.getHttpServer())
      .post(`/api/v1/classrooms/${id}/archive`)
      .set(...auth(owner.accessToken))
    expect(archive.status).toBe(201)
    expect(archive.body.isArchived).toBe(true)
    expect(archive.body.archivedAt).toBeTruthy()
    expect(archive.body.isActive).toBe(false)

    // UNARCHIVE
    const unarchive = await supertest(app.getHttpServer())
      .post(`/api/v1/classrooms/${id}/unarchive`)
      .set(...auth(owner.accessToken))
    expect(unarchive.status).toBe(201)
    expect(unarchive.body.isArchived).toBe(false)
    expect(unarchive.body.archivedAt).toBeNull()
    expect(unarchive.body.isActive).toBe(true)

    // SOFT DELETE -> 204, then no longer visible
    const del = await supertest(app.getHttpServer())
      .delete(`/api/v1/classrooms/${id}`)
      .set(...auth(owner.accessToken))
    expect(del.status).toBe(204)

    const getAfter = await supertest(app.getHttpServer())
      .get(`/api/v1/classrooms/${id}`)
      .set(...auth(owner.accessToken))
    expect(getAfter.status).toBe(404)
  })

  it('lists classrooms with cursor pagination, search and archived filter', async () => {
    const owner = await registerAndLogin(app)

    const created: string[] = []
    for (let i = 0; i < 5; i++) {
      const res = await createClassroom(owner.accessToken, { name: `Class ${i}`, subject: 'Science' })
      expect(res.status).toBe(201)
      created.push(res.body.id)
    }

    // Page 1
    const page1 = await supertest(app.getHttpServer())
      .get('/api/v1/classrooms?limit=2')
      .set(...auth(owner.accessToken))
    expect(page1.status).toBe(200)
    expect(page1.body.data).toHaveLength(2)
    expect(page1.body.pageInfo.nextCursor).toBeTruthy()

    // Page 2 uses cursor — no overlap with page 1
    const page2 = await supertest(app.getHttpServer())
      .get(`/api/v1/classrooms?limit=2&cursor=${page1.body.pageInfo.nextCursor}`)
      .set(...auth(owner.accessToken))
    expect(page2.status).toBe(200)
    expect(page2.body.data).toHaveLength(2)
    const ids1 = new Set((page1.body.data as { id: string }[]).map((c) => c.id))
    const ids2 = (page2.body.data as { id: string }[]).map((c) => c.id)
    expect(ids2.some((cid) => ids1.has(cid))).toBe(false)

    // Search by name (space URL-encoded to be safe across query parsers)
    const search = await supertest(app.getHttpServer())
      .get(`/api/v1/classrooms?q=${encodeURIComponent('Class 3')}`)
      .set(...auth(owner.accessToken))
    expect(search.status).toBe(200)
    expect((search.body.data as { name: string }[]).map((c) => c.name)).toEqual(['Class 3'])

    // Archive one, then verify the active list excludes it and the archived list includes it.
    const archivedId = created[0] as string
    await supertest(app.getHttpServer())
      .post(`/api/v1/classrooms/${archivedId}/archive`)
      .set(...auth(owner.accessToken))

    const activeList = await supertest(app.getHttpServer())
      .get('/api/v1/classrooms?limit=100')
      .set(...auth(owner.accessToken))
    expect(activeList.status).toBe(200)
    expect((activeList.body.data as { id: string }[]).map((c) => c.id)).not.toContain(archivedId)

    const archivedList = await supertest(app.getHttpServer())
      .get('/api/v1/classrooms?archived=true&limit=100')
      .set(...auth(owner.accessToken))
    expect(archivedList.status).toBe(200)
    expect((archivedList.body.data as { id: string }[]).map((c) => c.id)).toContain(archivedId)
  })

  it('enrolls a student, lists the roster, updates and drops the enrollment', async () => {
    const owner = await registerAndLogin(app)
    const classroomRes = await createClassroom(owner.accessToken)
    const classroomId: string = classroomRes.body.id
    const student = await seedStudent(owner, 'Ada Lovelace')

    // ENROLL
    const enroll = await supertest(app.getHttpServer())
      .post(`/api/v1/classrooms/${classroomId}/enroll`)
      .set(...auth(owner.accessToken))
      .send({ studentId: student.id })
    expect(enroll.status).toBe(201)
    expect(enroll.body.studentId).toBe(student.id)
    expect(enroll.body.classroomId).toBe(classroomId)
    expect(enroll.body.status).toBe('ACTIVE')
    const enrollmentId: string = enroll.body.id

    // ROSTER via GET classroom (students + studentCount)
    const withRoster = await supertest(app.getHttpServer())
      .get(`/api/v1/classrooms/${classroomId}`)
      .set(...auth(owner.accessToken))
    expect(withRoster.status).toBe(200)
    expect(withRoster.body.studentCount).toBe(1)
    expect((withRoster.body.students as { id: string }[]).map((s) => s.id)).toEqual([student.id])

    // UPDATE enrollment status -> TRANSFERRED
    const update = await supertest(app.getHttpServer())
      .patch(`/api/v1/classrooms/${classroomId}/enrollments/${enrollmentId}`)
      .set(...auth(owner.accessToken))
      .send({ status: 'TRANSFERRED' })
    expect(update.status).toBe(200)
    expect(update.body.status).toBe('TRANSFERRED')

    // Non-ACTIVE enrollment drops out of the active roster/count
    const afterTransfer = await supertest(app.getHttpServer())
      .get(`/api/v1/classrooms/${classroomId}`)
      .set(...auth(owner.accessToken))
    expect(afterTransfer.body.studentCount).toBe(0)

    // Re-activate via enroll (upsert), then DROP via DELETE -> 204
    await supertest(app.getHttpServer())
      .post(`/api/v1/classrooms/${classroomId}/enroll`)
      .set(...auth(owner.accessToken))
      .send({ studentId: student.id })

    const drop = await supertest(app.getHttpServer())
      .delete(`/api/v1/classrooms/${classroomId}/enrollments/${enrollmentId}`)
      .set(...auth(owner.accessToken))
    expect(drop.status).toBe(204)

    const dropped = await prisma.enrollment.findUnique({ where: { id: enrollmentId } })
    expect(dropped?.status).toBe('DROPPED')
  })

  it('rejects enrolling a student owned by another teacher (404)', async () => {
    const owner = await registerAndLogin(app)
    const other = await registerAndLogin(app)
    const classroomRes = await createClassroom(owner.accessToken)
    const foreignStudent = await seedStudent(other, 'Foreign Student')

    const enroll = await supertest(app.getHttpServer())
      .post(`/api/v1/classrooms/${classroomRes.body.id}/enroll`)
      .set(...auth(owner.accessToken))
      .send({ studentId: foreignStudent.id })
    // requireStudent -> 403 (student exists but not owned). Accept either 403/404 defensively.
    expect([403, 404]).toContain(enroll.status)
  })

  it('manages grade categories (create, list, update, delete)', async () => {
    const owner = await registerAndLogin(app)
    const classroomId: string = (await createClassroom(owner.accessToken)).body.id

    const create = await supertest(app.getHttpServer())
      .post(`/api/v1/classrooms/${classroomId}/grade-categories`)
      .set(...auth(owner.accessToken))
      .send({ name: 'Homework', weight: 30, dropLowest: 1, color: '#ff0000' })
    expect(create.status).toBe(201)
    expect(create.body.name).toBe('Homework')
    expect(create.body.weight).toBe(30)
    expect(create.body.dropLowest).toBe(1)
    expect(create.body.assignmentCount).toBe(0)
    const categoryId: string = create.body.id

    const list = await supertest(app.getHttpServer())
      .get(`/api/v1/classrooms/${classroomId}/grade-categories`)
      .set(...auth(owner.accessToken))
    expect(list.status).toBe(200)
    expect((list.body as { id: string }[]).map((c) => c.id)).toContain(categoryId)

    const update = await supertest(app.getHttpServer())
      .patch(`/api/v1/grade-categories/${categoryId}`)
      .set(...auth(owner.accessToken))
      .send({ name: 'Quizzes', weight: 40 })
    expect(update.status).toBe(200)
    expect(update.body.name).toBe('Quizzes')
    expect(update.body.weight).toBe(40)

    const del = await supertest(app.getHttpServer())
      .delete(`/api/v1/grade-categories/${categoryId}`)
      .set(...auth(owner.accessToken))
    expect(del.status).toBe(204)

    const listAfter = await supertest(app.getHttpServer())
      .get(`/api/v1/classrooms/${classroomId}/grade-categories`)
      .set(...auth(owner.accessToken))
    expect((listAfter.body as { id: string }[]).map((c) => c.id)).not.toContain(categoryId)
  })

  it('manages learning standards (create, bulk, list, update, delete)', async () => {
    const owner = await registerAndLogin(app)
    const classroomId: string = (await createClassroom(owner.accessToken)).body.id

    const create = await supertest(app.getHttpServer())
      .post(`/api/v1/classrooms/${classroomId}/standards`)
      .set(...auth(owner.accessToken))
      .send({ code: 'CCSS.1', title: 'Add fractions' })
    expect(create.status).toBe(201)
    expect(create.body.code).toBe('CCSS.1')
    const standardId: string = create.body.id

    // BULK — one valid, one duplicate code (unique [classroomId, code]) should fail.
    const bulk = await supertest(app.getHttpServer())
      .post(`/api/v1/classrooms/${classroomId}/standards/bulk`)
      .set(...auth(owner.accessToken))
      .send({
        standards: [
          { code: 'CCSS.2', title: 'Subtract fractions' },
          { code: 'CCSS.1', title: 'Duplicate code' },
        ],
      })
    expect(bulk.status).toBe(201)
    expect(bulk.body.ok).toHaveLength(1)
    expect(bulk.body.failed).toHaveLength(1)

    const list = await supertest(app.getHttpServer())
      .get(`/api/v1/classrooms/${classroomId}/standards`)
      .set(...auth(owner.accessToken))
    expect(list.status).toBe(200)
    expect((list.body as { code: string }[]).map((s) => s.code).sort()).toEqual(['CCSS.1', 'CCSS.2'])

    const update = await supertest(app.getHttpServer())
      .patch(`/api/v1/standards/${standardId}`)
      .set(...auth(owner.accessToken))
      .send({ title: 'Add proper fractions' })
    expect(update.status).toBe(200)
    expect(update.body.title).toBe('Add proper fractions')

    const del = await supertest(app.getHttpServer())
      .delete(`/api/v1/standards/${standardId}`)
      .set(...auth(owner.accessToken))
    expect(del.status).toBe(204)
  })

  it('creates, lists, gets, updates, publishes and deletes assignments', async () => {
    const owner = await registerAndLogin(app)
    const classroomId: string = (await createClassroom(owner.accessToken)).body.id

    const create = await supertest(app.getHttpServer())
      .post(`/api/v1/classrooms/${classroomId}/assignments`)
      .set(...auth(owner.accessToken))
      .send({ title: 'Worksheet 1', type: 'HOMEWORK', maxScore: 50 })
    expect(create.status).toBe(201)
    expect(create.body.title).toBe('Worksheet 1')
    expect(create.body.type).toBe('HOMEWORK')
    expect(create.body.maxScore).toBe(50)
    expect(create.body.isPublished).toBe(false)
    const assignmentId: string = create.body.id

    const list = await supertest(app.getHttpServer())
      .get(`/api/v1/classrooms/${classroomId}/assignments`)
      .set(...auth(owner.accessToken))
    expect(list.status).toBe(200)
    expect((list.body.data as { id: string }[]).map((a) => a.id)).toContain(assignmentId)
    expect(list.body.pageInfo).toBeDefined()

    const get = await supertest(app.getHttpServer())
      .get(`/api/v1/assignments/${assignmentId}`)
      .set(...auth(owner.accessToken))
    expect(get.status).toBe(200)
    expect(get.body.id).toBe(assignmentId)

    const update = await supertest(app.getHttpServer())
      .patch(`/api/v1/assignments/${assignmentId}`)
      .set(...auth(owner.accessToken))
      .send({ title: 'Worksheet 1 (revised)', maxScore: 60 })
    expect(update.status).toBe(200)
    expect(update.body.title).toBe('Worksheet 1 (revised)')
    expect(update.body.maxScore).toBe(60)

    const publish = await supertest(app.getHttpServer())
      .post(`/api/v1/assignments/${assignmentId}/publish`)
      .set(...auth(owner.accessToken))
    expect(publish.status).toBe(201)
    expect(publish.body.isPublished).toBe(true)

    const unpublish = await supertest(app.getHttpServer())
      .post(`/api/v1/assignments/${assignmentId}/unpublish`)
      .set(...auth(owner.accessToken))
    expect(unpublish.status).toBe(201)
    expect(unpublish.body.isPublished).toBe(false)

    const del = await supertest(app.getHttpServer())
      .delete(`/api/v1/assignments/${assignmentId}`)
      .set(...auth(owner.accessToken))
    expect(del.status).toBe(204)

    const getAfter = await supertest(app.getHttpServer())
      .get(`/api/v1/assignments/${assignmentId}`)
      .set(...auth(owner.accessToken))
    expect(getAfter.status).toBe(404)
  })

  it('enforces ownership: teacher B cannot read/update/delete teacher A classroom (403)', async () => {
    const teacherA = await registerAndLogin(app)
    const teacherB = await registerAndLogin(app)
    const classroomId: string = (await createClassroom(teacherA.accessToken)).body.id

    const read = await supertest(app.getHttpServer())
      .get(`/api/v1/classrooms/${classroomId}`)
      .set(...auth(teacherB.accessToken))
    expect(read.status).toBe(403)

    const update = await supertest(app.getHttpServer())
      .patch(`/api/v1/classrooms/${classroomId}`)
      .set(...auth(teacherB.accessToken))
      .send({ name: 'Hijacked' })
    expect(update.status).toBe(403)

    const remove = await supertest(app.getHttpServer())
      .delete(`/api/v1/classrooms/${classroomId}`)
      .set(...auth(teacherB.accessToken))
    expect(remove.status).toBe(403)

    // Teacher B's list does not include teacher A's classroom.
    const list = await supertest(app.getHttpServer())
      .get('/api/v1/classrooms?limit=100')
      .set(...auth(teacherB.accessToken))
    expect(list.status).toBe(200)
    expect((list.body.data as { id: string }[]).map((c) => c.id)).not.toContain(classroomId)
  })

  it('returns 404 for a non-existent classroom', async () => {
    const owner = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .get('/api/v1/classrooms/cl00000000000000000000000')
      .set(...auth(owner.accessToken))
    expect(res.status).toBe(404)
  })
})
