import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { auth, createAdmin, purgeAdminState } from '../helpers/admin.helpers.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

const FLAG_PREFIX = 'test-flag-'

describe('Admin feature flags (e2e)', () => {
  let app: NestFastifyApplication

  beforeAll(async () => {
    app = await createTestApp()
  })
  beforeEach(async () => {
    await purgeAdminState(app)
    const prisma = app.get(PrismaService)
    await prisma.featureFlag.deleteMany({ where: { key: { startsWith: FLAG_PREFIX } } })
  })
  afterAll(async () => {
    const prisma = app.get(PrismaService)
    await prisma.featureFlag.deleteMany({ where: { key: { startsWith: FLAG_PREFIX } } })
    await app.close()
  })

  async function seedFlag(): Promise<string> {
    const key = `${FLAG_PREFIX}${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    const prisma = app.get(PrismaService)
    await prisma.featureFlag.create({
      data: { key, description: 'e2e test flag', enabled: false },
    })
    return key
  }

  it('lists, reads, and updates a flag', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const key = await seedFlag()

    const list = await supertest(app.getHttpServer())
      .get('/api/v1/admin/flags')
      .set(...auth(admin.accessToken))
    expect(list.status).toBe(200)
    expect(list.body.some((f: { key: string }) => f.key === key)).toBe(true)

    const patch = await supertest(app.getHttpServer())
      .patch(`/api/v1/admin/flags/${key}`)
      .set(...auth(admin.accessToken))
      .send({ enabled: true, rolloutPercent: 50 })
    expect(patch.status).toBe(200)
    expect(patch.body.enabled).toBe(true)
    expect(patch.body.rolloutPercent).toBe(50)

    const single = await supertest(app.getHttpServer())
      .get(`/api/v1/admin/flags/${key}`)
      .set(...auth(admin.accessToken))
    expect(single.body.enabled).toBe(true)
  })

  it('rejects an invalid cohort shape', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const key = await seedFlag()

    const res = await supertest(app.getHttpServer())
      .patch(`/api/v1/admin/flags/${key}`)
      .set(...auth(admin.accessToken))
      .send({ rolloutCohort: { unknownField: true } })
    expect(res.status).toBe(400)
  })

  it('the kill switch sets killSwitch on the flag', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const key = await seedFlag()

    const res = await supertest(app.getHttpServer())
      .post(`/api/v1/admin/flags/${key}/killswitch`)
      .set(...auth(admin.accessToken))
      .send({ enabled: true })
    expect(res.status).toBe(200)
    expect(res.body.killSwitch).toBe(true)
  })
})
