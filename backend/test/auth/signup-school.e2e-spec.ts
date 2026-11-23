import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { registerAndLogin } from '../helpers/auth.helpers.js'
import { resetDb } from '../helpers/test-db.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'
import { DEFAULT_SCHOOL_ID } from '../../src/modules/auth/repositories/default-school.js'

/**
 * B12: a self-registered teacher is school-scoped, and every tenant create is
 * stamped with the caller's school. Without one, every create failed with a
 * TenantStampError (500). Sign-up now places the account in the default school.
 */
describe('Sign-up joins the default school (e2e)', () => {
  let app: NestFastifyApplication
  let prisma: PrismaService

  beforeAll(async () => {
    app = await createTestApp()
    prisma = app.get(PrismaService)
  })

  beforeEach(async () => {
    // Truncates School too, so this also covers recreating the default school.
    await resetDb(app)
  })

  afterAll(async () => {
    await app.close()
  })

  it('assigns the default school and lets the new teacher create a classroom', async () => {
    const teacher = await registerAndLogin(app)

    const user = await prisma.user.findUniqueOrThrow({ where: { id: teacher.userId } })
    expect(user.schoolId).toBe(DEFAULT_SCHOOL_ID)

    const res = await supertest(app.getHttpServer())
      .post('/api/v1/classrooms')
      .set('Authorization', `Bearer ${teacher.accessToken}`)
      .send({ name: 'Algebra I', subject: 'Math' })
    expect(res.status).toBe(201)
  })
})
