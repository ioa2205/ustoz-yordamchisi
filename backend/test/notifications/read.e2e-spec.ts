import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import supertest from 'supertest'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin, type RegisteredUser } from '../helpers/auth.helpers.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'
import { NotificationsService } from '../../src/modules/notifications/in-app/notifications.service.js'

describe('in-app notifications', () => {
  let app: NestFastifyApplication
  let user: RegisteredUser
  let service: NotificationsService
  let prisma: PrismaService

  beforeAll(async () => {
    app = await createTestApp()
    await purgeAuthState(app)
    user = await registerAndLogin(app)
    service = app.get(NotificationsService)
    prisma = app.get(PrismaService)
    await prisma.notification.deleteMany({ where: { userId: user.userId } })
  })

  afterAll(async () => {
    await prisma.notification.deleteMany({ where: { userId: user.userId } })
    await purgeAuthState(app)
    await app.close()
  })

  it('lists notifications with unread count and mark-read flow', async () => {
    // Seed 3 notifications
    await service.create({ userId: user.userId, type: 'job_completed', title: 'Lesson plan ready' })
    await service.create({ userId: user.userId, type: 'risk_changed', title: 'Risk shift' })
    await service.create({ userId: user.userId, type: 'system', title: 'Welcome aboard' })

    // GET /notifications
    const listRes = await supertest(app.getHttpServer())
      .get('/api/v1/notifications')
      .set('authorization', `Bearer ${user.accessToken}`)
    expect(listRes.status).toBe(200)
    expect(listRes.body.items).toHaveLength(3)
    expect(listRes.body.unreadCount).toBe(3)
    const firstId = listRes.body.items[0].id

    // unread-count
    const countRes = await supertest(app.getHttpServer())
      .get('/api/v1/notifications/unread-count')
      .set('authorization', `Bearer ${user.accessToken}`)
    expect(countRes.status).toBe(200)
    expect(countRes.body.count).toBe(3)

    // PATCH /notifications/:id/read
    const readRes = await supertest(app.getHttpServer())
      .patch(`/api/v1/notifications/${firstId}/read`)
      .set('authorization', `Bearer ${user.accessToken}`)
    expect(readRes.status).toBe(200)
    expect(readRes.body.readAt).toBeTruthy()

    // unread filter
    const unreadOnlyRes = await supertest(app.getHttpServer())
      .get('/api/v1/notifications')
      .query({ unreadOnly: 'true' })
      .set('authorization', `Bearer ${user.accessToken}`)
    expect(unreadOnlyRes.status).toBe(200)
    expect(unreadOnlyRes.body.items).toHaveLength(2)
    expect(unreadOnlyRes.body.unreadCount).toBe(2)
  })

  it('marks all read', async () => {
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/notifications/read-all')
      .set('authorization', `Bearer ${user.accessToken}`)
    expect(res.status).toBe(200)
    expect(typeof res.body.updated).toBe('number')

    const remaining = await service.unreadCount(user.userId)
    expect(remaining).toBe(0)
  })

  it('returns 404 marking a foreign notification', async () => {
    const other = await registerAndLogin(app, `other+${Date.now()}@test.local`)
    const created = await service.create({
      userId: other.userId,
      type: 'system',
      title: 'Not yours',
    })
    const res = await supertest(app.getHttpServer())
      .patch(`/api/v1/notifications/${created.id}/read`)
      .set('authorization', `Bearer ${user.accessToken}`)
    expect(res.status).toBe(404)
  })
})
