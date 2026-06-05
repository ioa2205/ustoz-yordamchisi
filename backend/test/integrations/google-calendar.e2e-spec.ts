import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { CalendarEventType, IntegrationProvider } from '@prisma/client'
import { createTestApp } from '../helpers/create-test-app.js'
import { resetDb } from '../helpers/test-db.js'
import { registerAndLogin, authHeader } from '../helpers/auth.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'
import { GoogleCalendarService } from '../../src/modules/integrations/google-calendar.service.js'
import { encryptTokens } from '../../src/prisma/encryption.js'

const BASE = '/api/v1/integrations/google-calendar'

/**
 * Google Calendar integration (e2e).
 *
 * The OAuth `OAuth2Client` is constructed inline inside the service/processor
 * (not an injectable provider), so it cannot be swapped via `.overrideProvider`.
 * We therefore exercise every branch reachable *without* a real Google handshake:
 *   - status (disconnected / connected) — the connected row is seeded directly.
 *   - auth-url — asserted against the deployment's actual `configured` state.
 *   - sync — the guarded 409 when not connected, and the 202 enqueue when a
 *     connected integration exists (the in-process worker no-ops on the seeded
 *     row; we only assert the HTTP contract).
 *   - disconnect — removes the integration.
 *   - the public OAuth callback's error redirects (missing params / bad state).
 *   - read-only enforcement: PATCHing a `GOOGLE`-sourced CalendarEvent is rejected.
 * The token-exchange happy path of `callback` and the live `events.list` fetch
 * in the processor require real Google credentials and are not covered here.
 */
describe('Google Calendar integration (e2e)', () => {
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

  /** Seeds a connected GOOGLE_CALENDAR integration row for `userId`. */
  async function seedConnected(userId: string, externalId = 'teacher@gmail.com'): Promise<void> {
    await prisma.userIntegration.create({
      data: {
        userId,
        provider: IntegrationProvider.GOOGLE_CALENDAR,
        externalId,
        encryptedTokens: encryptTokens({ access_token: 'fake', refresh_token: 'fake' }),
        metadata: { scope: 'calendar.readonly' },
        isConnected: true,
      },
    })
  }

  describe('GET /status', () => {
    it('reports disconnected with no integration row', async () => {
      const user = await registerAndLogin(app)
      const res = await supertest(app.getHttpServer())
        .get(`${BASE}/status`)
        .set(...authHeader(user.accessToken))

      expect(res.status).toBe(200)
      expect(res.body.connected).toBe(false)
      expect(res.body.integration).toBeNull()
      expect(typeof res.body.configured).toBe('boolean')
    })

    it('reports connected once an integration row exists', async () => {
      const user = await registerAndLogin(app)
      await seedConnected(user.userId, 'linked@gmail.com')

      const res = await supertest(app.getHttpServer())
        .get(`${BASE}/status`)
        .set(...authHeader(user.accessToken))

      expect(res.status).toBe(200)
      expect(res.body.connected).toBe(true)
      expect(res.body.integration).toMatchObject({
        provider: 'GOOGLE_CALENDAR',
        externalId: 'linked@gmail.com',
        isConnected: true,
      })
      expect(typeof res.body.integration.id).toBe('string')
    })

    it('requires authentication', async () => {
      const res = await supertest(app.getHttpServer()).get(`${BASE}/status`)
      expect(res.status).toBe(401)
    })

    it('scopes status per-user (another user stays disconnected)', async () => {
      const owner = await registerAndLogin(app)
      await seedConnected(owner.userId)
      const other = await registerAndLogin(app)

      const res = await supertest(app.getHttpServer())
        .get(`${BASE}/status`)
        .set(...authHeader(other.accessToken))

      expect(res.status).toBe(200)
      expect(res.body.connected).toBe(false)
      expect(res.body.integration).toBeNull()
    })
  })

  describe('GET /auth-url', () => {
    it('returns an auth URL when OAuth is configured, else 503', async () => {
      const user = await registerAndLogin(app)
      const configured = app.get(GoogleCalendarService).isConfigured()

      const res = await supertest(app.getHttpServer())
        .get(`${BASE}/auth-url`)
        .set(...authHeader(user.accessToken))

      if (configured) {
        expect(res.status).toBe(200)
        expect(typeof res.body.authUrl).toBe('string')
        expect(res.body.authUrl).toContain('accounts.google.com')
      } else {
        expect(res.status).toBe(503)
        expect(res.body.error.code).toBe('GOOGLE_OAUTH_NOT_CONFIGURED')
      }
    })

    it('requires authentication', async () => {
      const res = await supertest(app.getHttpServer()).get(`${BASE}/auth-url`)
      expect(res.status).toBe(401)
    })
  })

  describe('POST /sync', () => {
    it('rejects with 409 when Google Calendar is not connected', async () => {
      const user = await registerAndLogin(app)
      const res = await supertest(app.getHttpServer())
        .post(`${BASE}/sync`)
        .set(...authHeader(user.accessToken))

      expect(res.status).toBe(409)
      expect(res.body.error.code).toBe('CONFLICT')
    })

    it('enqueues a sync job (202 + jobId) when connected', async () => {
      const user = await registerAndLogin(app)
      await seedConnected(user.userId)

      const res = await supertest(app.getHttpServer())
        .post(`${BASE}/sync`)
        .set(...authHeader(user.accessToken))

      expect(res.status).toBe(202)
      expect(typeof res.body.jobId).toBe('string')
      expect(res.body.jobId.length).toBeGreaterThan(0)
    })

    it('requires authentication', async () => {
      const res = await supertest(app.getHttpServer()).post(`${BASE}/sync`)
      expect(res.status).toBe(401)
    })
  })

  describe('DELETE / (disconnect)', () => {
    it('removes the integration and flips status to disconnected', async () => {
      const user = await registerAndLogin(app)
      await seedConnected(user.userId)

      const del = await supertest(app.getHttpServer())
        .delete(BASE)
        .set(...authHeader(user.accessToken))
      expect(del.status).toBe(204)

      const status = await supertest(app.getHttpServer())
        .get(`${BASE}/status`)
        .set(...authHeader(user.accessToken))
      expect(status.status).toBe(200)
      expect(status.body.connected).toBe(false)
      expect(status.body.integration).toBeNull()

      const row = await prisma.userIntegration.findUnique({
        where: {
          userId_provider: {
            userId: user.userId,
            provider: IntegrationProvider.GOOGLE_CALENDAR,
          },
        },
      })
      expect(row).toBeNull()
    })

    it('is idempotent — disconnect with no integration still 204', async () => {
      const user = await registerAndLogin(app)
      const res = await supertest(app.getHttpServer())
        .delete(BASE)
        .set(...authHeader(user.accessToken))
      expect(res.status).toBe(204)
    })

    it('requires authentication', async () => {
      const res = await supertest(app.getHttpServer()).delete(BASE)
      expect(res.status).toBe(401)
    })
  })

  describe('GET /callback (public OAuth redirect)', () => {
    it('redirects with an error code when params are missing', async () => {
      const res = await supertest(app.getHttpServer()).get(`${BASE}/callback`)
      expect(res.status).toBe(302)
      expect(res.headers.location).toContain('status=error')
      expect(res.headers.location).toContain('code=MISSING_PARAMS')
      expect(res.headers.location).toContain('/settings/integrations/google-calendar')
    })

    it('surfaces a provider-supplied error param in the redirect', async () => {
      const res = await supertest(app.getHttpServer())
        .get(`${BASE}/callback`)
        .query({ error: 'access_denied' })
      expect(res.status).toBe(302)
      expect(res.headers.location).toContain('status=error')
      expect(res.headers.location).toContain('code=access_denied')
    })

    it('redirects with OAUTH_STATE_INVALID for an unknown/expired state', async () => {
      const res = await supertest(app.getHttpServer())
        .get(`${BASE}/callback`)
        .query({ code: 'some-auth-code', state: 'never-minted-state' })
      expect(res.status).toBe(302)
      expect(res.headers.location).toContain('status=error')
      // requireClient() runs *after* the state lookup; when OAuth is unconfigured
      // an unknown state still fails the state check first.
      expect(res.headers.location).toContain('code=OAUTH_STATE_INVALID')
    })
  })

  describe('read-only enforcement for GOOGLE-sourced calendar events', () => {
    /** Creates a GOOGLE-typed mirror event (only the sync worker may write these). */
    async function seedGoogleEvent(ownerId: string): Promise<string> {
      const row = await prisma.calendarEvent.create({
        data: {
          ownerId,
          title: 'Synced meeting',
          type: CalendarEventType.GOOGLE,
          googleEventId: 'gcal-evt-1',
          startsAt: new Date('2026-06-01T09:00:00.000Z'),
          endsAt: new Date('2026-06-01T10:00:00.000Z'),
          allDay: false,
        },
      })
      return row.id
    }

    it('rejects PATCH of a GOOGLE event with 409 CONFLICT', async () => {
      const user = await registerAndLogin(app)
      const eventId = await seedGoogleEvent(user.userId)

      const res = await supertest(app.getHttpServer())
        .patch(`/api/v1/calendar/events/${eventId}`)
        .set(...authHeader(user.accessToken))
        .send({ title: 'Renamed locally' })

      expect(res.status).toBe(409)
      expect(res.body.error.code).toBe('CONFLICT')

      // The title must be unchanged in the DB.
      const row = await prisma.calendarEvent.findUnique({ where: { id: eventId } })
      expect(row?.title).toBe('Synced meeting')
    })

    it('allows PATCH of a user-authored event (control case)', async () => {
      const user = await registerAndLogin(app)
      const created = await supertest(app.getHttpServer())
        .post('/api/v1/calendar/events')
        .set(...authHeader(user.accessToken))
        .send({
          title: 'Office hours',
          type: 'PERSONAL',
          startsAt: '2026-06-02T09:00:00.000Z',
          endsAt: '2026-06-02T10:00:00.000Z',
        })
      expect(created.status).toBe(201)
      const eventId = created.body.id as string
      expect(typeof eventId).toBe('string')

      const res = await supertest(app.getHttpServer())
        .patch(`/api/v1/calendar/events/${eventId}`)
        .set(...authHeader(user.accessToken))
        .send({ title: 'Office hours (updated)' })

      expect(res.status).toBe(200)
      expect(res.body.title).toBe('Office hours (updated)')
      expect(res.body.type).toBe('PERSONAL')
    })

    it("returns 404 (not 409) when another user PATCHes someone else's GOOGLE event", async () => {
      const owner = await registerAndLogin(app)
      const eventId = await seedGoogleEvent(owner.userId)
      const intruder = await registerAndLogin(app)

      const res = await supertest(app.getHttpServer())
        .patch(`/api/v1/calendar/events/${eventId}`)
        .set(...authHeader(intruder.accessToken))
        .send({ title: 'hijacked' })

      expect(res.status).toBe(404)
      expect(res.body.error.code).toBe('NOT_FOUND')
    })
  })
})
