import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

describe('Grades bulk (e2e)', () => {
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

  it('returns partial success per row', async () => {
    const user = await registerAndLogin(app)
    const classroom = await prisma.classroom.create({ data: { teacherId: user.userId, name: '5A', subject: 'Math' } })
    const student = await prisma.student.create({ data: { createdById: user.userId, fullName: 'Aliya' } })
    await prisma.enrollment.create({ data: { classroomId: classroom.id, studentId: student.id } })
    const assignment = await prisma.assignment.create({
      data: { classroomId: classroom.id, title: 'Quiz', type: 'QUIZ', maxScore: 20 },
    })

    const res = await supertest(app.getHttpServer())
      .post('/api/v1/grades/bulk')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send([
        { assignmentId: assignment.id, studentId: student.id, score: 18 },
        { assignmentId: assignment.id, studentId: student.id, score: 99 },
      ])

    expect(res.status).toBe(201)
    expect(res.body.ok).toHaveLength(1)
    expect(res.body.failed).toHaveLength(1)
    expect(res.body.failed[0].error).toContain('maxScore')
  })
})
