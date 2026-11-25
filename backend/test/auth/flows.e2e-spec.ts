import { createHash } from 'node:crypto'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { resetDb } from '../helpers/test-db.js'
import {
  registerAndLogin,
  strongPassword,
  uniqueEmail,
} from '../helpers/auth.helpers.js'
import { authHeader } from '../helpers/auth.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

/**
 * Covers the auth endpoints not exercised by the existing login/logout/me/
 * refresh/register specs:
 *   - POST /auth/password/forgot   (request reset; enumeration-safe 202)
 *   - POST /auth/password/reset    (stubbed → 503; validation negatives)
 *   - POST /auth/password/change   (authenticated; rotates credentials)
 *   - POST /auth/logout/all        (authenticated; revokes every session)
 *   - POST /auth/phone/send-code   (authenticated; writes PhoneVerification)
 *   - POST /auth/phone/verify      (authenticated; links + marks verified)
 *   - POST /auth/socket-token      (authenticated; one-shot WS token)
 *
 * NOTE on phone SMS: PhoneVerificationService currently logs a dev stub and
 * persists a `PhoneVerification` row in Postgres — it does NOT route through the
 * Eskiz SMS client. So delivery is asserted against the DB row (and, for verify,
 * by seeding a row with a known SHA-256 code hash) rather than a MockEskiz spy.
 */
describe('auth flows (e2e)', () => {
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

  const server = () => app.getHttpServer()

  it('issues an uncached CSRF cookie only to an authenticated caller', async () => {
    await supertest(server()).get('/api/v1/auth/csrf').expect(401)

    const user = await registerAndLogin(app)
    const issued = await supertest(server())
      .get('/api/v1/auth/csrf')
      .set(...authHeader(user.accessToken))
      .expect(204)
      .expect('Cache-Control', 'no-store')

    expect(issued.headers['set-cookie']).toEqual(
      expect.arrayContaining([expect.stringMatching(/^ta_csrf=[A-Za-z0-9_-]{43};/)]),
    )
  })

  // CSRF double-submit: refresh / logout / logout/all / password/change are
  // mounted behind CsrfMiddleware, which only checks that the `ta_csrf` cookie
  // equals the `x-csrf-token` header (no session tie), so any matching pair
  // satisfies it.
  const CSRF = 'csrf-test-token'
  const withCsrf = (r: supertest.Test): supertest.Test =>
    r.set('Cookie', `ta_csrf=${CSRF}`).set('x-csrf-token', CSRF)

  // Each test gets a distinct phone so the per-minute Redis throttle
  // (keyed by phone, and not cleared by resetDb) never bleeds across tests.
  let phoneCounter = 0
  const uniquePhone = (): string => {
    phoneCounter += 1
    return `+99890${String(1000000 + phoneCounter).slice(-7)}`
  }

  const sha256 = (code: string): string =>
    createHash('sha256').update(code).digest('hex')

  // ─── password/forgot ─────────────────────────────────────────────────

  describe('POST /auth/password/forgot', () => {
    it('returns 202 queued for a known account', async () => {
      const user = await registerAndLogin(app)
      const res = await supertest(server())
        .post('/api/v1/auth/password/forgot')
        .send({ email: user.email })

      expect(res.status).toBe(202)
      expect(res.body.status).toBe('queued')
    })

    it('returns 202 queued for an unknown account (no enumeration)', async () => {
      const res = await supertest(server())
        .post('/api/v1/auth/password/forgot')
        .send({ email: uniqueEmail('nobody') })

      expect(res.status).toBe(202)
      expect(res.body.status).toBe('queued')
    })

    it('rejects a malformed email with 400', async () => {
      const res = await supertest(server())
        .post('/api/v1/auth/password/forgot')
        .send({ email: 'not-an-email' })

      expect(res.status).toBe(400)
    })
  })

  // ─── password/reset ───────────────────────────────────────────────────

  describe('POST /auth/password/reset', () => {
    it('returns 400 TOKEN_INVALID_OR_EXPIRED for an unknown token', async () => {
      const res = await supertest(server())
        .post('/api/v1/auth/password/reset')
        .send({ token: 'unknown-reset-token', password: strongPassword() })

      expect(res.status).toBe(400)
      expect(res.body.error.code).toBe('TOKEN_INVALID_OR_EXPIRED')
    })

    it('rejects a missing token with 400', async () => {
      const res = await supertest(server())
        .post('/api/v1/auth/password/reset')
        .send({ password: strongPassword() })

      expect(res.status).toBe(400)
    })

    it('rejects a weak password with 400', async () => {
      const res = await supertest(server())
        .post('/api/v1/auth/password/reset')
        .send({ token: 'some-reset-token', password: 'short' })

      expect(res.status).toBe(400)
    })
  })

  // ─── password/change ───────────────────────────────────────────────────

  describe('POST /auth/password/change', () => {
    it('changes the password (204) and the new password logs in while the old fails', async () => {
      const user = await registerAndLogin(app)
      const newPassword = 'BrandNew!Pass987'

      const change = await withCsrf(supertest(server()).post('/api/v1/auth/password/change'))
        .set(...authHeader(user.accessToken))
        .send({ currentPassword: user.password, newPassword })

      expect(change.status).toBe(204)

      const oldLogin = await supertest(server())
        .post('/api/v1/auth/login')
        .send({ email: user.email, password: user.password })
      expect(oldLogin.status).toBe(401)
      expect(oldLogin.body.error.code).toBe('INVALID_CREDENTIALS')

      const newLogin = await supertest(server())
        .post('/api/v1/auth/login')
        .send({ email: user.email, password: newPassword })
      expect(newLogin.status).toBe(200)
      expect(newLogin.body.accessToken).toEqual(expect.any(String))
    })

    it('rejects an incorrect current password with 401 INVALID_CREDENTIALS', async () => {
      const user = await registerAndLogin(app)

      const res = await withCsrf(supertest(server()).post('/api/v1/auth/password/change'))
        .set(...authHeader(user.accessToken))
        .send({ currentPassword: 'WrongCurrent!123', newPassword: 'BrandNew!Pass987' })

      expect(res.status).toBe(401)
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS')
    })

    it('rejects a weak new password with 400', async () => {
      const user = await registerAndLogin(app)

      const res = await withCsrf(supertest(server()).post('/api/v1/auth/password/change'))
        .set(...authHeader(user.accessToken))
        .send({ currentPassword: user.password, newPassword: 'weak' })

      expect(res.status).toBe(400)
    })

    it('requires authentication (401 without a token)', async () => {
      // CSRF passes (matching pair) so we isolate the missing-auth path.
      const res = await withCsrf(supertest(server()).post('/api/v1/auth/password/change'))
        .send({ currentPassword: strongPassword(), newPassword: 'BrandNew!Pass987' })

      expect(res.status).toBe(401)
    })
  })

  // ─── logout/all ─────────────────────────────────────────────────────────

  describe('POST /auth/logout/all', () => {
    it('returns 204 and revokes every refresh token for the user', async () => {
      const user = await registerAndLogin(app)

      const res = await withCsrf(supertest(server()).post('/api/v1/auth/logout/all'))
        .set(...authHeader(user.accessToken))
      expect(res.status).toBe(204)

      // The web refresh cookie minted at registration must no longer rotate.
      const replay = await supertest(server())
        .post('/api/v1/auth/refresh')
        .set('Cookie', `ta_refresh=${user.refreshCookie}; ta_csrf=${user.csrfCookie}`)
        .set('x-csrf-token', user.csrfCookie)
      expect(replay.status).toBe(401)
    })

    it('requires authentication (401 without a token)', async () => {
      const res = await withCsrf(supertest(server()).post('/api/v1/auth/logout/all'))
      expect(res.status).toBe(401)
    })
  })

  // ─── socket-token ─────────────────────────────────────────────────────

  describe('POST /auth/socket-token', () => {
    it('returns a token and an expiry for an authenticated user', async () => {
      const user = await registerAndLogin(app)

      const res = await supertest(server())
        .post('/api/v1/auth/socket-token')
        .set(...authHeader(user.accessToken))

      expect(res.status).toBe(200)
      expect(res.body.token).toEqual(expect.any(String))
      expect(res.body.expiresAt).toEqual(expect.any(String))
      expect(Number.isNaN(Date.parse(res.body.expiresAt))).toBe(false)
    })

    it('requires authentication (401 without a token)', async () => {
      const res = await supertest(server()).post('/api/v1/auth/socket-token')
      expect(res.status).toBe(401)
    })
  })

  // ─── phone/send-code ─────────────────────────────────────────────────

  describe('POST /auth/phone/send-code', () => {
    it('returns 202 sent and persists a PhoneVerification row', async () => {
      const user = await registerAndLogin(app)
      const phoneE164 = uniquePhone()

      const res = await supertest(server())
        .post('/api/v1/auth/phone/send-code')
        .set(...authHeader(user.accessToken))
        .send({ phoneE164 })

      expect(res.status).toBe(202)
      expect(res.body.status).toBe('sent')

      const row = await prisma.phoneVerification.findFirst({ where: { phoneE164 } })
      expect(row).not.toBeNull()
      expect(row?.verifiedAt).toBeNull()
      expect(row?.usedAt).toBeNull()
    })

    it('throttles a second request for the same phone within the window (429 RATE_LIMITED)', async () => {
      const user = await registerAndLogin(app)
      const phoneE164 = uniquePhone()

      const first = await supertest(server())
        .post('/api/v1/auth/phone/send-code')
        .set(...authHeader(user.accessToken))
        .send({ phoneE164 })
      expect(first.status).toBe(202)

      const second = await supertest(server())
        .post('/api/v1/auth/phone/send-code')
        .set(...authHeader(user.accessToken))
        .send({ phoneE164 })
      expect(second.status).toBe(429)
      expect(second.body.error.code).toBe('RATE_LIMITED')
    })

    it('rejects a non-E.164 phone with 400', async () => {
      const user = await registerAndLogin(app)

      const res = await supertest(server())
        .post('/api/v1/auth/phone/send-code')
        .set(...authHeader(user.accessToken))
        .send({ phoneE164: '12345' })

      expect(res.status).toBe(400)
    })

    it('requires authentication (401 without a token)', async () => {
      const res = await supertest(server())
        .post('/api/v1/auth/phone/send-code')
        .send({ phoneE164: uniquePhone() })

      expect(res.status).toBe(401)
    })
  })

  // ─── phone/verify ─────────────────────────────────────────────────────

  describe('POST /auth/phone/verify', () => {
    it('links the phone and marks it verified for a correct code (204)', async () => {
      const user = await registerAndLogin(app)
      const phoneE164 = uniquePhone()
      const code = '123456'
      await prisma.phoneVerification.create({
        data: {
          phoneE164,
          codeHash: sha256(code),
          expiresAt: new Date(Date.now() + 5 * 60 * 1000),
        },
      })

      const res = await supertest(server())
        .post('/api/v1/auth/phone/verify')
        .set(...authHeader(user.accessToken))
        .send({ phoneE164, code })

      expect(res.status).toBe(204)

      const updated = await prisma.user.findUnique({ where: { id: user.userId } })
      expect(updated?.phoneE164).toBe(phoneE164)
      expect(updated?.phoneVerifiedAt).not.toBeNull()

      const row = await prisma.phoneVerification.findFirst({ where: { phoneE164 } })
      expect(row?.verifiedAt).not.toBeNull()
      expect(row?.usedAt).not.toBeNull()
    })

    it('rejects an incorrect code with 400 PHONE_CODE_INVALID and increments attempts', async () => {
      const user = await registerAndLogin(app)
      const phoneE164 = uniquePhone()
      await prisma.phoneVerification.create({
        data: {
          phoneE164,
          codeHash: sha256('111111'),
          expiresAt: new Date(Date.now() + 5 * 60 * 1000),
        },
      })

      const res = await supertest(server())
        .post('/api/v1/auth/phone/verify')
        .set(...authHeader(user.accessToken))
        .send({ phoneE164, code: '999999' })

      expect(res.status).toBe(400)
      expect(res.body.error.code).toBe('PHONE_CODE_INVALID')

      const row = await prisma.phoneVerification.findFirst({ where: { phoneE164 } })
      expect(row?.attempts).toBe(1)
    })

    it('returns 400 PHONE_CODE_EXPIRED when no active code exists', async () => {
      const user = await registerAndLogin(app)
      const phoneE164 = uniquePhone()
      // Seed an already-expired row so it is not "active".
      await prisma.phoneVerification.create({
        data: {
          phoneE164,
          codeHash: sha256('123456'),
          expiresAt: new Date(Date.now() - 60 * 1000),
        },
      })

      const res = await supertest(server())
        .post('/api/v1/auth/phone/verify')
        .set(...authHeader(user.accessToken))
        .send({ phoneE164, code: '123456' })

      expect(res.status).toBe(400)
      expect(res.body.error.code).toBe('PHONE_CODE_EXPIRED')
    })

    it('rejects a non-6-digit code with 400 (validation)', async () => {
      const user = await registerAndLogin(app)

      const res = await supertest(server())
        .post('/api/v1/auth/phone/verify')
        .set(...authHeader(user.accessToken))
        .send({ phoneE164: uniquePhone(), code: '12ab' })

      expect(res.status).toBe(400)
    })

    it('requires authentication (401 without a token)', async () => {
      const res = await supertest(server())
        .post('/api/v1/auth/phone/verify')
        .send({ phoneE164: uniquePhone(), code: '123456' })

      expect(res.status).toBe(401)
    })
  })
})
