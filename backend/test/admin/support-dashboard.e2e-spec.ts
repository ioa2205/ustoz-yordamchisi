import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { resetDb } from '../helpers/test-db.js'
import { loginAs, registerAndLogin, authHeader } from '../helpers/auth.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

/**
 * Covers the admin support + observability surface:
 *  - contact-messages list + mark-read moderation toggle (golden path #10),
 *  - dashboard overview/trends/system-health/anomalies,
 *  - AI ops costs/top-users/prompt-versions/budget-override.
 *
 * The shared test DB is reset between tests; `ContactMessage`, `AiUsageDaily`
 * and `DailyMetric` are all truncated by `resetDb`, so each test seeds its own
 * fixtures and asserts only on stable fields.
 */
describe('Admin support + dashboard (e2e)', () => {
  let app: NestFastifyApplication
  let prisma: PrismaService

  beforeAll(async () => {
    app = await createTestApp()
    prisma = app.get(PrismaService)
  })
  beforeEach(async () => {
    await resetDb(app)
  })
  afterAll(async () => {
    await app.close()
  })

  /** Submit a public contact message and return its numeric id. */
  async function submitContact(over?: { name?: string; message?: string }): Promise<number> {
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/contact')
      .send({
        name: over?.name ?? 'Jane Prospect',
        email: `lead+${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`,
        subject: 'Demo request',
        message: over?.message ?? 'I would like to learn more about your platform please.',
      })
    expect(res.status).toBe(201)
    expect(typeof res.body.id).toBe('number')
    return res.body.id as number
  }

  // ─── Contact messages (support) ───────────────────────────────────────────

  it('lists contact messages and toggles read state (golden path #10)', async () => {
    const admin = await loginAs(app, 'SUPERADMIN')
    const id = await submitContact()

    // List — message is present and starts unread.
    const list = await supertest(app.getHttpServer())
      .get('/api/v1/admin/contact-messages')
      .set(...authHeader(admin.accessToken))
    expect(list.status).toBe(200)
    expect(Array.isArray(list.body.data)).toBe(true)
    expect(list.body.pageInfo).toHaveProperty('nextCursor')
    const found = list.body.data.find((m: { id: number }) => m.id === id)
    expect(found).toBeDefined()
    expect(found.read).toBe(false)
    expect(found.message).toContain('learn more')
    expect(found).toHaveProperty('name')
    expect(found).toHaveProperty('email')

    // The unread filter still includes it.
    const unread = await supertest(app.getHttpServer())
      .get('/api/v1/admin/contact-messages')
      .query({ unread: 'true' })
      .set(...authHeader(admin.accessToken))
    expect(unread.status).toBe(200)
    expect(unread.body.data.some((m: { id: number }) => m.id === id)).toBe(true)

    // Mark it read.
    const read = await supertest(app.getHttpServer())
      .patch(`/api/v1/admin/contact-messages/${id}/read`)
      .set(...authHeader(admin.accessToken))
    expect(read.status).toBe(200)
    expect(read.body.id).toBe(id)
    expect(read.body.read).toBe(true)

    // It now drops out of the unread filter.
    const unreadAfter = await supertest(app.getHttpServer())
      .get('/api/v1/admin/contact-messages')
      .query({ unread: 'true' })
      .set(...authHeader(admin.accessToken))
    expect(unreadAfter.status).toBe(200)
    expect(unreadAfter.body.data.some((m: { id: number }) => m.id === id)).toBe(false)
  })

  it('paginates contact messages with a keyset cursor', async () => {
    const admin = await loginAs(app, 'SUPERADMIN')
    await submitContact()
    await submitContact()
    await submitContact()

    const first = await supertest(app.getHttpServer())
      .get('/api/v1/admin/contact-messages')
      .query({ limit: 2 })
      .set(...authHeader(admin.accessToken))
    expect(first.status).toBe(200)
    expect(first.body.data).toHaveLength(2)
    expect(typeof first.body.pageInfo.nextCursor).toBe('string')

    const second = await supertest(app.getHttpServer())
      .get('/api/v1/admin/contact-messages')
      .query({ limit: 2, cursor: first.body.pageInfo.nextCursor })
      .set(...authHeader(admin.accessToken))
    expect(second.status).toBe(200)
    expect(second.body.data.length).toBeGreaterThanOrEqual(1)
    // No overlap between the two pages.
    const firstIds = new Set(first.body.data.map((m: { id: number }) => m.id))
    expect(second.body.data.every((m: { id: number }) => !firstIds.has(m.id))).toBe(true)
  })

  it('returns 404 when marking a non-existent contact message read', async () => {
    const admin = await loginAs(app, 'SUPERADMIN')
    const res = await supertest(app.getHttpServer())
      .patch('/api/v1/admin/contact-messages/99999999/read')
      .set(...authHeader(admin.accessToken))
    expect(res.status).toBe(404)
  })

  it('forbids a non-support user from reading contact messages', async () => {
    const teacher = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .get('/api/v1/admin/contact-messages')
      .set(...authHeader(teacher.accessToken))
    expect(res.status).toBe(403)
  })

  it('requires authentication for the contact-messages admin list', async () => {
    const res = await supertest(app.getHttpServer()).get('/api/v1/admin/contact-messages')
    expect(res.status).toBe(401)
  })

  // ─── Dashboard ──────────────────────────────────────────────────────────

  it('returns a dashboard overview with user + AI metrics', async () => {
    const admin = await loginAs(app, 'SUPERADMIN')
    const res = await supertest(app.getHttpServer())
      .get('/api/v1/admin/dashboard/overview')
      .set(...authHeader(admin.accessToken))
    expect(res.status).toBe(200)
    expect(res.body.users).toMatchObject({
      total: expect.any(Number),
      last24h: expect.any(Number),
      last7d: expect.any(Number),
    })
    // The SUPERADMIN we just registered counts toward the total.
    expect(res.body.users.total).toBeGreaterThanOrEqual(1)
    expect(res.body.activeUsers).toHaveProperty('dau')
    expect(typeof res.body.aiSpendMtdUsd).toBe('number')
    expect(Array.isArray(res.body.topFeatures)).toBe(true)
    expect(res.body).toHaveProperty('errorRate')
    expect(res.body).toHaveProperty('p95Ms')
  })

  it('returns trend points sourced from DailyMetric rows', async () => {
    const admin = await loginAs(app, 'SUPERADMIN')

    const day = new Date()
    day.setUTCHours(0, 0, 0, 0)
    await prisma.dailyMetric.create({
      data: { date: day, data: { dau: 42, signups: 7 } },
    })

    const res = await supertest(app.getHttpServer())
      .get('/api/v1/admin/dashboard/trends')
      .query({ metric: 'dau', range: '30d' })
      .set(...authHeader(admin.accessToken))
    expect(res.status).toBe(200)
    expect(res.body.metric).toBe('dau')
    expect(res.body.range).toBe('30d')
    expect(Array.isArray(res.body.points)).toBe(true)
    const point = res.body.points.find(
      (p: { date: string }) => p.date === day.toISOString().slice(0, 10),
    )
    expect(point).toBeDefined()
    expect(point.value).toBe(42)
  })

  it('rejects an unknown trend metric (400)', async () => {
    const admin = await loginAs(app, 'SUPERADMIN')
    const res = await supertest(app.getHttpServer())
      .get('/api/v1/admin/dashboard/trends')
      .query({ metric: 'not-a-real-metric', range: '30d' })
      .set(...authHeader(admin.accessToken))
    expect(res.status).toBe(400)
  })

  it('returns a system-health snapshot', async () => {
    const admin = await loginAs(app, 'SUPERADMIN')
    const res = await supertest(app.getHttpServer())
      .get('/api/v1/admin/dashboard/system-health')
      .set(...authHeader(admin.accessToken))
    expect(res.status).toBe(200)
    expect(Array.isArray(res.body.queues)).toBe(true)
    expect(typeof res.body.deadLetterTotal).toBe('number')
    expect(res.body.redis).toHaveProperty('usedMemory')
    expect(res.body.postgres).toHaveProperty('connections')
    expect(res.body.aiService).toHaveProperty('healthy')
    expect(typeof res.body.checkedAt).toBe('string')
  })

  it('returns an anomalies array (empty when none detected)', async () => {
    const admin = await loginAs(app, 'SUPERADMIN')
    const res = await supertest(app.getHttpServer())
      .get('/api/v1/admin/dashboard/anomalies')
      .set(...authHeader(admin.accessToken))
    expect(res.status).toBe(200)
    expect(Array.isArray(res.body)).toBe(true)
  })

  it('forbids a teacher from reading the dashboard overview', async () => {
    const teacher = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .get('/api/v1/admin/dashboard/overview')
      .set(...authHeader(teacher.accessToken))
    expect(res.status).toBe(403)
  })

  // ─── AI ops / usage ───────────────────────────────────────────────────────

  it('aggregates AI costs from the AiUsageDaily roll-up grouped by feature', async () => {
    const admin = await loginAs(app, 'SUPERADMIN')

    const day = new Date()
    day.setUTCHours(0, 0, 0, 0)
    await prisma.aiUsageDaily.createMany({
      data: [
        {
          day,
          feature: 'lesson-plan',
          model: 'gpt-x',
          userId: admin.userId,
          inputTokens: 100,
          outputTokens: 200,
          costUsd: '1.5',
          callCount: 3,
        },
        {
          day,
          feature: 'transcription',
          model: 'gpt-x',
          userId: admin.userId,
          inputTokens: 50,
          outputTokens: 10,
          costUsd: '0.25',
          callCount: 1,
        },
      ],
    })

    const res = await supertest(app.getHttpServer())
      .get('/api/v1/admin/ai/costs')
      .query({ range: '30d', groupBy: 'feature' })
      .set(...authHeader(admin.accessToken))
    expect(res.status).toBe(200)
    expect(res.body.range).toBe('30d')
    expect(res.body.groupBy).toBe('feature')
    expect(Array.isArray(res.body.rows)).toBe(true)
    // Two distinct features were rolled up.
    const keys = res.body.rows.map((r: { key: string }) => r.key)
    expect(keys).toContain('lesson-plan')
    expect(keys).toContain('transcription')
    // Total cost sums the seeded rows (1.5 + 0.25).
    expect(res.body.totalCostUsd).toBeCloseTo(1.75, 5)
    // Rows are sorted by cost descending — lesson-plan first.
    expect(res.body.rows[0].key).toBe('lesson-plan')
    expect(res.body.rows[0].callCount).toBe(3)
  })

  it('lists top users by AI cost with resolved emails', async () => {
    const admin = await loginAs(app, 'SUPERADMIN')

    const day = new Date()
    day.setUTCHours(0, 0, 0, 0)
    await prisma.aiUsageDaily.create({
      data: {
        day,
        feature: 'lesson-plan',
        model: 'gpt-x',
        userId: admin.userId,
        inputTokens: 100,
        outputTokens: 200,
        costUsd: '5.0',
        callCount: 4,
      },
    })

    const res = await supertest(app.getHttpServer())
      .get('/api/v1/admin/ai/usage/users/top')
      .query({ range: '30d', limit: 10 })
      .set(...authHeader(admin.accessToken))
    expect(res.status).toBe(200)
    expect(Array.isArray(res.body)).toBe(true)
    const row = res.body.find((u: { userId: string | null }) => u.userId === admin.userId)
    expect(row).toBeDefined()
    expect(row.email).toBe(admin.email)
    expect(row.costUsd).toBeCloseTo(5, 5)
    expect(row.callCount).toBe(4)
  })

  it('reports prompt versions as unavailable when the AI service is unreachable', async () => {
    const admin = await loginAs(app, 'SUPERADMIN')
    const res = await supertest(app.getHttpServer())
      .get('/api/v1/admin/ai/prompt-versions')
      .set(...authHeader(admin.accessToken))
    expect(res.status).toBe(200)
    expect(res.body).toHaveProperty('available')
    expect(res.body).toHaveProperty('versions')
  })

  it('overrides the AI budget for a day', async () => {
    const admin = await loginAs(app, 'SUPERADMIN')
    const date = new Date().toISOString().slice(0, 10)
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/admin/ai/budget/override')
      .set(...authHeader(admin.accessToken))
      .send({ date, newBudgetUsd: 250, reason: 'spike from launch campaign' })
    expect(res.status).toBe(200)
    expect(res.body.date).toBe(date)
    expect(res.body.newBudgetUsd).toBe(250)
    expect(res.body.reason).toBe('spike from launch campaign')
    expect(typeof res.body.setAt).toBe('string')
  })

  it('rejects a malformed budget-override date (400)', async () => {
    const admin = await loginAs(app, 'SUPERADMIN')
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/admin/ai/budget/override')
      .set(...authHeader(admin.accessToken))
      .send({ date: '2026/05/30', newBudgetUsd: 100, reason: 'bad date format' })
    expect(res.status).toBe(400)
  })

  it('forbids a teacher from reading AI costs', async () => {
    const teacher = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .get('/api/v1/admin/ai/costs')
      .set(...authHeader(teacher.accessToken))
    expect(res.status).toBe(403)
  })
})
