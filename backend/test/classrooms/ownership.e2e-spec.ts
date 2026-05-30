import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { Role } from '@prisma/client'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

describe('Classrooms ownership (e2e)', () => {
  let app: NestFastifyApplication
  let prisma: PrismaService

  beforeAll(async () => {
    app = await createTestApp()
    prisma = app.get(PrismaService)
  })

  beforeEach(async () => {
    await prisma.classroom.deleteMany({})
    await purgeAuthState(app)
  })

  afterAll(async () => {
    await app.close()
  })

  it("teacher A can't see teacher B's classroom, but admin can", async () => {
    const teacherA = await registerAndLogin(app)
    const teacherB = await registerAndLogin(app)
    const classroom = await prisma.classroom.create({
      data: { teacherId: teacherB.userId, name: 'B Class', subject: 'Math' },
    })

    const denied = await supertest(app.getHttpServer())
      .get(`/api/v1/classrooms/${classroom.id}`)
      .set('Authorization', `Bearer ${teacherA.accessToken}`)
    expect(denied.status).toBe(403)

    await prisma.user.update({ where: { id: teacherA.userId }, data: { role: Role.ADMIN } })
    const login = await supertest(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: teacherA.email, password: teacherA.password })

    const allowed = await supertest(app.getHttpServer())
      .get(`/api/v1/classrooms/${classroom.id}`)
      .set('Authorization', `Bearer ${login.body.accessToken}`)
    expect(allowed.status).toBe(200)
    expect(allowed.body.id).toBe(classroom.id)
  })
})
