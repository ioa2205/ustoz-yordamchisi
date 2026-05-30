import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

describe('Attendance upsert (e2e)', () => {
  let app: NestFastifyApplication
  let prisma: PrismaService

  beforeAll(async () => {
    app = await createTestApp()
    prisma = app.get(PrismaService)
  })

  beforeEach(async () => {
    await prisma.attendanceRecord.deleteMany({})
    await prisma.enrollment.deleteMany({})
    await prisma.student.deleteMany({})
    await prisma.classroom.deleteMany({})
    await purgeAuthState(app)
  })

  afterAll(async () => {
    await app.close()
  })

  it('same date twice updates in place', async () => {
    const user = await registerAndLogin(app)
    const classroom = await prisma.classroom.create({ data: { teacherId: user.userId, name: '5A', subject: 'Math' } })
    const student = await prisma.student.create({ data: { createdById: user.userId, fullName: 'Aliya' } })
    await prisma.enrollment.create({ data: { classroomId: classroom.id, studentId: student.id } })
    const headers = { Authorization: `Bearer ${user.accessToken}` }

    await supertest(app.getHttpServer())
      .post(`/api/v1/classrooms/${classroom.id}/attendance`)
      .set(headers)
      .send({ date: '2026-05-20', entries: [{ studentId: student.id, status: 'ABSENT' }] })

    const second = await supertest(app.getHttpServer())
      .post(`/api/v1/classrooms/${classroom.id}/attendance`)
      .set(headers)
      .send({ date: '2026-05-20', entries: [{ studentId: student.id, status: 'PRESENT', note: 'arrived' }] })

    expect(second.status).toBe(201)
    const rows = await prisma.attendanceRecord.findMany({ where: { classroomId: classroom.id, studentId: student.id } })
    expect(rows).toHaveLength(1)
    expect(rows[0]?.status).toBe('PRESENT')
    expect(rows[0]?.note).toBe('arrived')
  })
})
