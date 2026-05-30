import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

describe('Grades change log (e2e)', () => {
  let app: NestFastifyApplication
  let prisma: PrismaService

  beforeAll(async () => {
    app = await createTestApp()
    prisma = app.get(PrismaService)
  })

  beforeEach(async () => {
    await prisma.gradeChangeLog.deleteMany({})
    await prisma.grade.deleteMany({})
    await prisma.assignment.deleteMany({})
    await prisma.enrollment.deleteMany({})
    await prisma.student.deleteMany({})
    await prisma.classroom.deleteMany({})
    await purgeAuthState(app)
  })

  afterAll(async () => {
    await app.close()
  })

  it('appends GradeChangeLog with previousScore on every update', async () => {
    const user = await registerAndLogin(app)
    const classroom = await prisma.classroom.create({ data: { teacherId: user.userId, name: '5A', subject: 'Math' } })
    const student = await prisma.student.create({ data: { createdById: user.userId, fullName: 'Bek' } })
    await prisma.enrollment.create({ data: { classroomId: classroom.id, studentId: student.id } })
    const assignment = await prisma.assignment.create({ data: { classroomId: classroom.id, title: 'Quiz', type: 'QUIZ', maxScore: 20 } })
    const grade = await prisma.grade.create({ data: { assignmentId: assignment.id, studentId: student.id, score: 14 } })

    const res = await supertest(app.getHttpServer())
      .patch(`/api/v1/grades/${grade.id}`)
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ score: 17, feedback: 'corrected', reason: 'CORRECTION' })

    expect(res.status).toBe(200)
    const logs = await prisma.gradeChangeLog.findMany({ where: { gradeId: grade.id } })
    expect(logs).toHaveLength(1)
    expect(logs[0]?.oldScore).toBe(14)
    expect(logs[0]?.newScore).toBe(17)
  })
})
