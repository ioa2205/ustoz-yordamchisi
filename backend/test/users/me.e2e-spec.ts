import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'

describe('Users /me endpoints (e2e)', () => {
  let app: NestFastifyApplication

  beforeAll(async () => {
    app = await createTestApp()
  })

  beforeEach(async () => {
    await purgeAuthState(app)
  })

  afterAll(async () => {
    await app.close()
  })

  it('GET /users/me returns the same shape as /auth/me', async () => {
    const user = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${user.accessToken}`)
    expect(res.status).toBe(200)
    expect(res.body.user.email).toBe(user.email)
    expect(res.body.user.id).toBe(user.userId)
  })

  it('GET /users/me requires authentication', async () => {
    const res = await supertest(app.getHttpServer()).get('/api/v1/users/me')
    expect(res.status).toBe(401)
  })

  it('GET /users/me/profile returns the seeded profile', async () => {
    const user = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .get('/api/v1/users/me/profile')
      .set('Authorization', `Bearer ${user.accessToken}`)
    expect(res.status).toBe(200)
    expect(res.body.userId).toBe(user.userId)
    expect(res.body.fullName).toBe('Test User')
    expect(res.body.uiLocale).toBe('EN')
    expect(res.body.theme).toBe('LIGHT')
    expect(res.body.onboardingCompletedAt).toBeNull()
  })

  it('PATCH /users/me/profile updates allowed fields', async () => {
    const user = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .patch('/api/v1/users/me/profile')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({
        subject: 'Math',
        schoolName: 'Lyceum #1',
        experienceYears: 7,
        theme: 'DARK',
        accentColor: '#ff8800',
      })
    expect(res.status).toBe(200)
    expect(res.body.subject).toBe('Math')
    expect(res.body.schoolName).toBe('Lyceum #1')
    expect(res.body.experienceYears).toBe(7)
    expect(res.body.theme).toBe('DARK')
    expect(res.body.accentColor).toBe('#ff8800')
  })

  it('PATCH /users/me/profile rejects unknown fields and invalid colors', async () => {
    const user = await registerAndLogin(app)
    const bad = await supertest(app.getHttpServer())
      .patch('/api/v1/users/me/profile')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ role: 'ADMIN' })
    expect(bad.status).toBe(400)
    expect(bad.body.error.code).toBe('VALIDATION_ERROR')

    const badColor = await supertest(app.getHttpServer())
      .patch('/api/v1/users/me/profile')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ accentColor: 'not-a-color' })
    expect(badColor.status).toBe(400)
  })

  it('PATCH /users/me/profile/complete-onboarding stamps the timestamp', async () => {
    const user = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .patch('/api/v1/users/me/profile/complete-onboarding')
      .set('Authorization', `Bearer ${user.accessToken}`)
    expect(res.status).toBe(200)
    expect(res.body.onboardingCompletedAt).toMatch(/\dT\d/)
  })

  it('GET/PATCH /users/me/preferences round-trip', async () => {
    const user = await registerAndLogin(app)
    const initial = await supertest(app.getHttpServer())
      .get('/api/v1/users/me/preferences')
      .set('Authorization', `Bearer ${user.accessToken}`)
    expect(initial.status).toBe(200)
    expect(initial.body.classScribeConsent).toBe(false)
    expect(initial.body.classScribeConsentAt).toBeNull()

    const patched = await supertest(app.getHttpServer())
      .patch('/api/v1/users/me/preferences')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({
        emailNotifications: { weeklyDigest: true, productUpdates: false },
        classScribeConsent: true,
      })
    expect(patched.status).toBe(200)
    expect(patched.body.emailNotifications.weeklyDigest).toBe(true)
    expect(patched.body.emailNotifications.productUpdates).toBe(false)
    expect(patched.body.classScribeConsent).toBe(true)
    expect(patched.body.classScribeConsentAt).not.toBeNull()

    // Partial patch keeps prior keys (merge, not overwrite).
    const merged = await supertest(app.getHttpServer())
      .patch('/api/v1/users/me/preferences')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ emailNotifications: { securityAlerts: true } })
    expect(merged.status).toBe(200)
    expect(merged.body.emailNotifications.weeklyDigest).toBe(true)
    expect(merged.body.emailNotifications.securityAlerts).toBe(true)
  })

  it('GET /users/me/integrations returns an (empty) list for a new user', async () => {
    const user = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .get('/api/v1/users/me/integrations')
      .set('Authorization', `Bearer ${user.accessToken}`)
    expect(res.status).toBe(200)
    expect(Array.isArray(res.body.integrations)).toBe(true)
    expect(res.body.integrations).toHaveLength(0)
  })

  it('DELETE /users/me soft-deletes and invalidates the access token', async () => {
    const user = await registerAndLogin(app)
    const del = await supertest(app.getHttpServer())
      .delete('/api/v1/users/me')
      .set('Authorization', `Bearer ${user.accessToken}`)
    expect(del.status).toBe(204)

    // Subsequent calls with the now-stale token must be rejected.
    const after = await supertest(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${user.accessToken}`)
    expect(after.status).toBe(401)
  })
})
