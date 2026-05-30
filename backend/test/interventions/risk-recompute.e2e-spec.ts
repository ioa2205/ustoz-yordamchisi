import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'
import { RiskScoringService } from '../../src/modules/interventions/risk-scoring.service.js'

describe('Risk recompute (e2e)', () => {
  let app: NestFastifyApplication
  let prisma: PrismaService
  let risk: RiskScoringService

  beforeAll(async () => {
    app = await createTestApp()
    prisma = app.get(PrismaService)
    risk = app.get(RiskScoringService)
  })

  beforeEach(async () => {
    await prisma.riskScore.deleteMany({})
    await prisma.attendanceRecord.deleteMany({})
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

  it('seeds grades and attendance, recomputes, and persists expected score ranges', async () => {
    const user = await registerAndLogin(app)
    const classroom = await prisma.classroom.create({ data: { teacherId: user.userId, name: '5A', subject: 'Math' } })
    const student = await prisma.student.create({ data: { createdById: user.userId, fullName: 'Aliya' } })
    await prisma.enrollment.create({ data: { classroomId: classroom.id, studentId: student.id } })
    const now = Date.now()
    for (let i = 0; i < 5; i++) {
      const assignment = await prisma.assignment.create({
        data: {
          classroomId: classroom.id,
          title: `Recent ${i}`,
          type: 'QUIZ',
          maxScore: 20,
          isPublished: true,
          assignedAt: new Date(now - i * 24 * 60 * 60 * 1000),
        },
      })
      await prisma.grade.create({ data: { assignmentId: assignment.id, studentId: student.id, score: 10 } })
    }
    await prisma.attendanceRecord.createMany({
      data: [
        { classroomId: classroom.id, studentId: student.id, date: new Date('2026-05-18'), status: 'ABSENT' },
        { classroomId: classroom.id, studentId: student.id, date: new Date('2026-05-19'), status: 'ABSENT' },
        { classroomId: classroom.id, studentId: student.id, date: new Date('2026-05-20'), status: 'PRESENT' },
      ],
    })

    const result = await risk.computeAndPersist(classroom.id, student.id)
    expect(result.recentPerformanceScore).toBe(15)
    expect(result.attendanceScore).toBe(20)
    expect(result.composite).toBeGreaterThanOrEqual(35)

    const saved = await prisma.riskScore.findFirst({ where: { classroomId: classroom.id, studentId: student.id } })
    expect(saved?.composite).toBe(result.composite)
  })
})
