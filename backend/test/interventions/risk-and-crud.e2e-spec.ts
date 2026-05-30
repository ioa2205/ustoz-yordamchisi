import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { Role } from '@prisma/client'
import { createTestApp } from '../helpers/create-test-app.js'
import { resetDb } from '../helpers/test-db.js'
import { loginAs, registerAndLogin, authHeader } from '../helpers/auth.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'
import { RiskScoringService, riskLevel } from '../../src/modules/interventions/risk-scoring.service.js'

const DAY = 24 * 60 * 60 * 1000

/** A teacher who owns a classroom + an enrolled student — the common prerequisite. */
async function seedTeacherClassroomStudent(
  app: NestFastifyApplication,
  prisma: PrismaService,
) {
  const teacher = await registerAndLogin(app)
  const classroom = await prisma.classroom.create({
    data: { teacherId: teacher.userId, name: '5A', subject: 'Math' },
  })
  const student = await prisma.student.create({
    data: { createdById: teacher.userId, fullName: 'Aliya Karimova' },
  })
  await prisma.enrollment.create({
    data: { classroomId: classroom.id, studentId: student.id, status: 'ACTIVE' },
  })
  return { teacher, classroom, student }
}

describe('Interventions: risk scoring + CRUD (e2e)', () => {
  let app: NestFastifyApplication
  let prisma: PrismaService
  let risk: RiskScoringService

  beforeAll(async () => {
    app = await createTestApp()
    prisma = app.get(PrismaService)
    risk = app.get(RiskScoringService)
  })

  beforeEach(async () => {
    await resetDb(app)
  })

  afterAll(async () => {
    await app.close()
  })

  // ----------------------------------------------------------------------
  // (a) Individual sub-score formulas
  // ----------------------------------------------------------------------
  describe('risk sub-score formulas', () => {
    it('gradeTrendScore: sharply declining (>15pt drop) scores 30', async () => {
      const { classroom, student } = await seedTeacherClassroomStudent(app, prisma)
      const now = Date.now()
      // Prior window (30-60d ago): 100% average.
      const prior = await prisma.assignment.create({
        data: { classroomId: classroom.id, title: 'Prior', type: 'TEST', maxScore: 100, assignedAt: new Date(now - 45 * DAY) },
      })
      await prisma.grade.create({ data: { assignmentId: prior.id, studentId: student.id, score: 100 } })
      // Current window (<30d): 50% average -> diff = -50 -> sharply_declining.
      const current = await prisma.assignment.create({
        data: { classroomId: classroom.id, title: 'Current', type: 'TEST', maxScore: 100, assignedAt: new Date(now - 3 * DAY) },
      })
      await prisma.grade.create({ data: { assignmentId: current.id, studentId: student.id, score: 50 } })

      const r = await risk.gradeTrendScore(classroom.id, student.id)
      expect(r.score).toBe(30)
      expect(r.description).toBe('sharply_declining')
      expect(r.currentAverage).toBe(50)
      expect(r.priorAverage).toBe(100)
    })

    it('gradeTrendScore: stable (within +/-5pt) scores 10', async () => {
      const { classroom, student } = await seedTeacherClassroomStudent(app, prisma)
      const now = Date.now()
      const prior = await prisma.assignment.create({
        data: { classroomId: classroom.id, title: 'Prior', type: 'TEST', maxScore: 100, assignedAt: new Date(now - 45 * DAY) },
      })
      await prisma.grade.create({ data: { assignmentId: prior.id, studentId: student.id, score: 80 } })
      const current = await prisma.assignment.create({
        data: { classroomId: classroom.id, title: 'Current', type: 'TEST', maxScore: 100, assignedAt: new Date(now - 3 * DAY) },
      })
      await prisma.grade.create({ data: { assignmentId: current.id, studentId: student.id, score: 80 } })

      const r = await risk.gradeTrendScore(classroom.id, student.id)
      expect(r.score).toBe(10)
      expect(r.description).toBe('stable')
    })

    it('gradeTrendScore: insufficient data (missing one window) scores 0', async () => {
      const { classroom, student } = await seedTeacherClassroomStudent(app, prisma)
      // Only a current-window grade, no prior -> priorAverage null -> insufficient_data.
      const current = await prisma.assignment.create({
        data: { classroomId: classroom.id, title: 'Current only', type: 'TEST', maxScore: 100, assignedAt: new Date(Date.now() - 3 * DAY) },
      })
      await prisma.grade.create({ data: { assignmentId: current.id, studentId: student.id, score: 70 } })

      const r = await risk.gradeTrendScore(classroom.id, student.id)
      expect(r.score).toBe(0)
      expect(r.description).toBe('insufficient_data')
    })

    it('missingWorkScore: 100% missing (recent published, due, ungraded) scores 25', async () => {
      const { classroom, student } = await seedTeacherClassroomStudent(app, prisma)
      const dueAt = new Date(Date.now() - 7 * DAY)
      await prisma.assignment.createMany({
        data: [
          { classroomId: classroom.id, title: 'HW1', type: 'HOMEWORK', maxScore: 100, isPublished: true, dueAt },
          { classroomId: classroom.id, title: 'HW2', type: 'HOMEWORK', maxScore: 100, isPublished: true, dueAt },
        ],
      })

      const r = await risk.missingWorkScore(classroom.id, student.id)
      expect(r.assignmentCount).toBe(2)
      expect(r.count).toBe(2)
      expect(r.score).toBe(25)
    })

    it('missingWorkScore: all graded scores 0', async () => {
      const { classroom, student } = await seedTeacherClassroomStudent(app, prisma)
      const dueAt = new Date(Date.now() - 7 * DAY)
      const a1 = await prisma.assignment.create({
        data: { classroomId: classroom.id, title: 'HW1', type: 'HOMEWORK', maxScore: 100, isPublished: true, dueAt },
      })
      const a2 = await prisma.assignment.create({
        data: { classroomId: classroom.id, title: 'HW2', type: 'HOMEWORK', maxScore: 100, isPublished: true, dueAt },
      })
      await prisma.grade.createMany({
        data: [
          { assignmentId: a1.id, studentId: student.id, score: 90 },
          { assignmentId: a2.id, studentId: student.id, score: 85 },
        ],
      })

      const r = await risk.missingWorkScore(classroom.id, student.id)
      expect(r.assignmentCount).toBe(2)
      expect(r.count).toBe(0)
      expect(r.score).toBe(0)
    })

    it('attendanceScore: low attendance (<75%) scores 20', async () => {
      const { classroom, student } = await seedTeacherClassroomStudent(app, prisma)
      // 1 present of 3 -> 33.3% -> below the 75% floor -> 20.
      await prisma.attendanceRecord.createMany({
        data: [
          { classroomId: classroom.id, studentId: student.id, date: new Date(Date.now() - 1 * DAY), status: 'PRESENT' },
          { classroomId: classroom.id, studentId: student.id, date: new Date(Date.now() - 2 * DAY), status: 'ABSENT' },
          { classroomId: classroom.id, studentId: student.id, date: new Date(Date.now() - 3 * DAY), status: 'ABSENT' },
        ],
      })

      const r = await risk.attendanceScore(classroom.id, student.id)
      expect(r.records).toBe(3)
      expect(r.attendanceRate).toBe(33.3)
      expect(r.score).toBe(20)
    })

    it('attendanceScore: PRESENT and LATE both count as attended (>=95% -> 0)', async () => {
      const { classroom, student } = await seedTeacherClassroomStudent(app, prisma)
      await prisma.attendanceRecord.createMany({
        data: [
          { classroomId: classroom.id, studentId: student.id, date: new Date(Date.now() - 1 * DAY), status: 'PRESENT' },
          { classroomId: classroom.id, studentId: student.id, date: new Date(Date.now() - 2 * DAY), status: 'LATE' },
        ],
      })

      const r = await risk.attendanceScore(classroom.id, student.id)
      expect(r.records).toBe(2)
      expect(r.attendanceRate).toBe(100)
      expect(r.score).toBe(0)
    })

    it('attendanceScore: no records -> neutral (rate 100, score 0)', async () => {
      const { classroom, student } = await seedTeacherClassroomStudent(app, prisma)
      const r = await risk.attendanceScore(classroom.id, student.id)
      expect(r.records).toBe(0)
      expect(r.attendanceRate).toBe(100)
      expect(r.score).toBe(0)
    })

    it('recentPerformanceScore: high average (>=80%) scores 0', async () => {
      const { classroom, student } = await seedTeacherClassroomStudent(app, prisma)
      const a = await prisma.assignment.create({
        data: { classroomId: classroom.id, title: 'Quiz', type: 'QUIZ', maxScore: 20, isPublished: true },
      })
      await prisma.grade.create({ data: { assignmentId: a.id, studentId: student.id, score: 18 } }) // 90%

      const r = await risk.recentPerformanceScore(classroom.id, student.id)
      expect(r.gradedCount).toBe(1)
      expect(r.average).toBe(90)
      expect(r.score).toBe(0)
    })

    it('recentPerformanceScore: low average (<60%) scores 15', async () => {
      const { classroom, student } = await seedTeacherClassroomStudent(app, prisma)
      const a = await prisma.assignment.create({
        data: { classroomId: classroom.id, title: 'Quiz', type: 'QUIZ', maxScore: 20, isPublished: true },
      })
      await prisma.grade.create({ data: { assignmentId: a.id, studentId: student.id, score: 5 } }) // 25%

      const r = await risk.recentPerformanceScore(classroom.id, student.id)
      expect(r.gradedCount).toBe(1)
      expect(r.average).toBe(25)
      expect(r.score).toBe(15)
    })

    it('recentPerformanceScore: published assignments but no grades -> default 8', async () => {
      const { classroom, student } = await seedTeacherClassroomStudent(app, prisma)
      await prisma.assignment.create({
        data: { classroomId: classroom.id, title: 'Quiz', type: 'QUIZ', maxScore: 20, isPublished: true },
      })

      const r = await risk.recentPerformanceScore(classroom.id, student.id)
      expect(r.gradedCount).toBe(0)
      expect(r.average).toBeNull()
      expect(r.score).toBe(8)
    })
  })

  // ----------------------------------------------------------------------
  // (b) Composite sum + riskLevel bucket boundaries
  // ----------------------------------------------------------------------
  describe('composite + riskLevel buckets', () => {
    it('riskLevel thresholds: LOW<30<=MEDIUM<50<=HIGH<70<=CRITICAL (boundaries exact)', () => {
      expect(riskLevel(0)).toBe('LOW')
      expect(riskLevel(29)).toBe('LOW')
      expect(riskLevel(30)).toBe('MEDIUM')
      expect(riskLevel(49)).toBe('MEDIUM')
      expect(riskLevel(50)).toBe('HIGH')
      expect(riskLevel(69)).toBe('HIGH')
      expect(riskLevel(70)).toBe('CRITICAL')
      expect(riskLevel(120)).toBe('CRITICAL')
    })

    it('compute(): composite is the sum of all sub-scores and level matches the bucket', async () => {
      const { classroom, student } = await seedTeacherClassroomStudent(app, prisma)
      const now = Date.now()
      // gradeTrend -> 30 (100% prior, 50% current).
      const prior = await prisma.assignment.create({
        data: { classroomId: classroom.id, title: 'Prior', type: 'TEST', maxScore: 100, assignedAt: new Date(now - 45 * DAY) },
      })
      await prisma.grade.create({ data: { assignmentId: prior.id, studentId: student.id, score: 100 } })
      const current = await prisma.assignment.create({
        data: { classroomId: classroom.id, title: 'Current', type: 'TEST', maxScore: 100, assignedAt: new Date(now - 3 * DAY) },
      })
      await prisma.grade.create({ data: { assignmentId: current.id, studentId: student.id, score: 50 } })
      // attendance -> 20 (1 of 3 present).
      await prisma.attendanceRecord.createMany({
        data: [
          { classroomId: classroom.id, studentId: student.id, date: new Date(now - 1 * DAY), status: 'PRESENT' },
          { classroomId: classroom.id, studentId: student.id, date: new Date(now - 2 * DAY), status: 'ABSENT' },
          { classroomId: classroom.id, studentId: student.id, date: new Date(now - 4 * DAY), status: 'ABSENT' },
        ],
      })

      const result = await risk.compute(classroom.id, student.id)
      const sum =
        result.gradeTrendScore +
        result.missingWorkScore +
        result.attendanceScore +
        result.recentPerformanceScore +
        result.aiPredictionScore
      expect(result.composite).toBe(sum)
      expect(result.gradeTrendScore).toBe(30)
      expect(result.attendanceScore).toBe(20)
      expect(result.aiPredictionScore).toBe(0)
      expect(result.level).toBe(riskLevel(result.composite))
      // 30 + 20 + (recent/missing default contributions) is comfortably >= 50.
      expect(['HIGH', 'CRITICAL']).toContain(result.level)
    })

    it('computeAndPersist(): persists the row and tracks previousLevel across runs', async () => {
      const { classroom, student } = await seedTeacherClassroomStudent(app, prisma)
      const first = await risk.computeAndPersist(classroom.id, student.id)
      expect(first.previousLevel).toBeNull()

      const saved = await prisma.riskScore.findFirst({
        where: { classroomId: classroom.id, studentId: student.id },
        orderBy: { computedAt: 'desc' },
      })
      expect(saved?.composite).toBe(first.composite)
      expect(saved?.level).toBe(first.level)

      const second = await risk.computeAndPersist(classroom.id, student.id)
      expect(second.previousLevel).toBe(first.level)
    })
  })

  // ----------------------------------------------------------------------
  // (b') Risk-scores listing endpoint
  // ----------------------------------------------------------------------
  describe('GET /classrooms/:id/risk-scores', () => {
    it('returns persisted risk scores with serialized sub-scores', async () => {
      const { teacher, classroom, student } = await seedTeacherClassroomStudent(app, prisma)
      const computed = await risk.computeAndPersist(classroom.id, student.id)

      const res = await supertest(app.getHttpServer())
        .get(`/api/v1/classrooms/${classroom.id}/risk-scores`)
        .set(...authHeader(teacher.accessToken))

      expect(res.status).toBe(200)
      expect(res.body.data).toHaveLength(1)
      const row = res.body.data[0]
      expect(row.id).toBe(computed.id)
      expect(row.studentId).toBe(student.id)
      expect(row.studentName).toBe('Aliya Karimova')
      expect(row.composite).toBe(computed.composite)
      expect(row.level).toBe(computed.level)
      expect(res.body.pageInfo.nextCursor).toBeNull()
    })

    it('filters by level via query param', async () => {
      const { teacher, classroom, student } = await seedTeacherClassroomStudent(app, prisma)
      await prisma.riskScore.create({
        data: { classroomId: classroom.id, studentId: student.id, composite: 10, level: 'LOW' },
      })
      await prisma.riskScore.create({
        data: { classroomId: classroom.id, studentId: student.id, composite: 80, level: 'CRITICAL' },
      })

      const res = await supertest(app.getHttpServer())
        .get(`/api/v1/classrooms/${classroom.id}/risk-scores?level=CRITICAL`)
        .set(...authHeader(teacher.accessToken))

      expect(res.status).toBe(200)
      expect(res.body.data).toHaveLength(1)
      expect(res.body.data[0].level).toBe('CRITICAL')
    })

    it("rejects a non-owner teacher with 403", async () => {
      const { classroom } = await seedTeacherClassroomStudent(app, prisma)
      const intruder = await registerAndLogin(app)

      const res = await supertest(app.getHttpServer())
        .get(`/api/v1/classrooms/${classroom.id}/risk-scores`)
        .set(...authHeader(intruder.accessToken))

      expect(res.status).toBe(403)
    })
  })

  // ----------------------------------------------------------------------
  // (c) Intervention CRUD endpoints
  // ----------------------------------------------------------------------
  describe('intervention CRUD', () => {
    it('creates an intervention for an enrolled student (happy path)', async () => {
      const { teacher, classroom, student } = await seedTeacherClassroomStudent(app, prisma)

      const res = await supertest(app.getHttpServer())
        .post(`/api/v1/classrooms/${classroom.id}/interventions`)
        .set(...authHeader(teacher.accessToken))
        .send({
          studentId: student.id,
          type: 'TUTORING',
          title: 'Weekly tutoring',
          description: 'Tuesdays after class',
          status: 'PLANNED',
        })

      expect(res.status).toBe(201)
      expect(res.body.id).toBeTruthy()
      expect(res.body.classroomId).toBe(classroom.id)
      expect(res.body.studentId).toBe(student.id)
      expect(res.body.studentName).toBe('Aliya Karimova')
      expect(res.body.type).toBe('TUTORING')
      expect(res.body.status).toBe('PLANNED')
      expect(res.body.title).toBe('Weekly tutoring')
      expect(res.body.notes).toEqual([])
    })

    it('applies schema defaults (type=OTHER, status=PLANNED) when omitted', async () => {
      const { teacher, classroom, student } = await seedTeacherClassroomStudent(app, prisma)

      const res = await supertest(app.getHttpServer())
        .post(`/api/v1/classrooms/${classroom.id}/interventions`)
        .set(...authHeader(teacher.accessToken))
        .send({ studentId: student.id, title: 'Generic plan' })

      expect(res.status).toBe(201)
      expect(res.body.type).toBe('OTHER')
      expect(res.body.status).toBe('PLANNED')
    })

    it('rejects creating an intervention for a non-enrolled student', async () => {
      const { teacher, classroom } = await seedTeacherClassroomStudent(app, prisma)
      // A student the teacher owns but who is NOT enrolled in this classroom.
      const other = await prisma.student.create({
        data: { createdById: teacher.userId, fullName: 'Bobur' },
      })

      const res = await supertest(app.getHttpServer())
        .post(`/api/v1/classrooms/${classroom.id}/interventions`)
        .set(...authHeader(teacher.accessToken))
        .send({ studentId: other.id, title: 'No enrollment' })

      expect(res.status).toBe(404)
    })

    it('lists interventions for a classroom', async () => {
      const { teacher, classroom, student } = await seedTeacherClassroomStudent(app, prisma)
      await prisma.intervention.create({
        data: { classroomId: classroom.id, studentId: student.id, type: 'PEER_SUPPORT', status: 'PLANNED', title: 'Buddy system' },
      })

      const res = await supertest(app.getHttpServer())
        .get(`/api/v1/classrooms/${classroom.id}/interventions`)
        .set(...authHeader(teacher.accessToken))

      expect(res.status).toBe(200)
      expect(res.body).toHaveLength(1)
      expect(res.body[0].title).toBe('Buddy system')
      expect(res.body[0].studentName).toBe('Aliya Karimova')
    })

    it('gets a single intervention by id', async () => {
      const { teacher, classroom, student } = await seedTeacherClassroomStudent(app, prisma)
      const created = await prisma.intervention.create({
        data: { classroomId: classroom.id, studentId: student.id, type: 'ONE_ON_ONE', status: 'PLANNED', title: 'Check-in' },
      })

      const res = await supertest(app.getHttpServer())
        .get(`/api/v1/interventions/${created.id}`)
        .set(...authHeader(teacher.accessToken))

      expect(res.status).toBe(200)
      expect(res.body.id).toBe(created.id)
      expect(res.body.title).toBe('Check-in')
    })

    it('updates an intervention (partial patch)', async () => {
      const { teacher, classroom, student } = await seedTeacherClassroomStudent(app, prisma)
      const created = await prisma.intervention.create({
        data: { classroomId: classroom.id, studentId: student.id, type: 'TUTORING', status: 'PLANNED', title: 'Original' },
      })

      const res = await supertest(app.getHttpServer())
        .patch(`/api/v1/interventions/${created.id}`)
        .set(...authHeader(teacher.accessToken))
        .send({ title: 'Updated title', status: 'IN_PROGRESS', effectivenessRating: 4 })

      expect(res.status).toBe(200)
      expect(res.body.title).toBe('Updated title')
      expect(res.body.status).toBe('IN_PROGRESS')
      expect(res.body.effectivenessRating).toBe(4)
      // unchanged field preserved
      expect(res.body.type).toBe('TUTORING')
      expect(res.body.studentName).toBe('Aliya Karimova')
    })

    it('transitions through start -> complete (timestamps + status)', async () => {
      const { teacher, classroom, student } = await seedTeacherClassroomStudent(app, prisma)
      const created = await prisma.intervention.create({
        data: { classroomId: classroom.id, studentId: student.id, type: 'TUTORING', status: 'PLANNED', title: 'Lifecycle' },
      })

      const started = await supertest(app.getHttpServer())
        .post(`/api/v1/interventions/${created.id}/start`)
        .set(...authHeader(teacher.accessToken))
      expect(started.status).toBe(201)
      expect(started.body.status).toBe('IN_PROGRESS')
      expect(started.body.startedAt).not.toBeNull()

      const completed = await supertest(app.getHttpServer())
        .post(`/api/v1/interventions/${created.id}/complete`)
        .set(...authHeader(teacher.accessToken))
      expect(completed.status).toBe(201)
      expect(completed.body.status).toBe('COMPLETED')
      expect(completed.body.completedAt).not.toBeNull()
    })

    it('adds a note and returns it on subsequent reads', async () => {
      const { teacher, classroom, student } = await seedTeacherClassroomStudent(app, prisma)
      const created = await prisma.intervention.create({
        data: { classroomId: classroom.id, studentId: student.id, type: 'TUTORING', status: 'PLANNED', title: 'With notes' },
      })

      const noteRes = await supertest(app.getHttpServer())
        .post(`/api/v1/interventions/${created.id}/notes`)
        .set(...authHeader(teacher.accessToken))
        .send({ body: 'Met with parent, agreed on plan.' })

      expect(noteRes.status).toBe(201)
      expect(noteRes.body.id).toBeTruthy()
      expect(noteRes.body.interventionId).toBe(created.id)
      expect(noteRes.body.authorId).toBe(teacher.userId)
      expect(noteRes.body.body).toBe('Met with parent, agreed on plan.')

      const getRes = await supertest(app.getHttpServer())
        .get(`/api/v1/interventions/${created.id}`)
        .set(...authHeader(teacher.accessToken))
      expect(getRes.status).toBe(200)
      expect(getRes.body.notes).toHaveLength(1)
      expect(getRes.body.notes[0].body).toBe('Met with parent, agreed on plan.')
    })

    it('deletes an intervention (204) and it is gone afterwards', async () => {
      const { teacher, classroom, student } = await seedTeacherClassroomStudent(app, prisma)
      const created = await prisma.intervention.create({
        data: { classroomId: classroom.id, studentId: student.id, type: 'TUTORING', status: 'PLANNED', title: 'Delete me' },
      })

      const del = await supertest(app.getHttpServer())
        .delete(`/api/v1/interventions/${created.id}`)
        .set(...authHeader(teacher.accessToken))
      expect(del.status).toBe(204)

      const after = await supertest(app.getHttpServer())
        .get(`/api/v1/interventions/${created.id}`)
        .set(...authHeader(teacher.accessToken))
      expect(after.status).toBe(404)
    })

    it('rejects validation errors (empty title) with 400', async () => {
      const { teacher, classroom, student } = await seedTeacherClassroomStudent(app, prisma)

      const res = await supertest(app.getHttpServer())
        .post(`/api/v1/classrooms/${classroom.id}/interventions`)
        .set(...authHeader(teacher.accessToken))
        .send({ studentId: student.id, title: '' })

      expect(res.status).toBe(400)
    })

    // ---------------- ownership negatives ----------------
    it("a different teacher cannot read another teacher's intervention", async () => {
      const { classroom, student } = await seedTeacherClassroomStudent(app, prisma)
      const created = await prisma.intervention.create({
        data: { classroomId: classroom.id, studentId: student.id, type: 'TUTORING', status: 'PLANNED', title: 'Private' },
      })
      const intruder = await registerAndLogin(app)

      const res = await supertest(app.getHttpServer())
        .get(`/api/v1/interventions/${created.id}`)
        .set(...authHeader(intruder.accessToken))

      // student.createdById ownership check fires first -> 403.
      expect(res.status).toBe(403)
    })

    it("a different teacher cannot update or delete another teacher's intervention", async () => {
      const { classroom, student } = await seedTeacherClassroomStudent(app, prisma)
      const created = await prisma.intervention.create({
        data: { classroomId: classroom.id, studentId: student.id, type: 'TUTORING', status: 'PLANNED', title: 'Locked' },
      })
      const intruder = await registerAndLogin(app)

      const patch = await supertest(app.getHttpServer())
        .patch(`/api/v1/interventions/${created.id}`)
        .set(...authHeader(intruder.accessToken))
        .send({ title: 'hijacked' })
      expect(patch.status).toBe(403)

      const del = await supertest(app.getHttpServer())
        .delete(`/api/v1/interventions/${created.id}`)
        .set(...authHeader(intruder.accessToken))
      expect(del.status).toBe(403)
    })

    it('an admin can read any intervention (ownership bypass)', async () => {
      const { classroom, student } = await seedTeacherClassroomStudent(app, prisma)
      const created = await prisma.intervention.create({
        data: { classroomId: classroom.id, studentId: student.id, type: 'TUTORING', status: 'PLANNED', title: 'Admin visible' },
      })
      const admin = await loginAs(app, Role.ADMIN)

      const res = await supertest(app.getHttpServer())
        .get(`/api/v1/interventions/${created.id}`)
        .set(...authHeader(admin.accessToken))

      expect(res.status).toBe(200)
      expect(res.body.id).toBe(created.id)
    })
  })
})
