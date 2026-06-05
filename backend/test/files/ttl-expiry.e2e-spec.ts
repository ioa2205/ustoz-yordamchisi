import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import supertest from 'supertest'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin, type RegisteredUser } from '../helpers/auth.helpers.js'
import { MockR2Client, withMockR2 } from '../helpers/mocks/index.js'
import { RedisService } from '../../src/redis/redis.service.js'
import { pngBytes } from '../helpers/files.js'

// Mirrors files.service.ts. UPLOAD_TTL_SECONDS = 15m, DOWNLOAD_TTL_SECONDS = 5m.
const UPLOAD_TTL_SECONDS = 15 * 60
const DOWNLOAD_TTL_SECONDS = 5 * 60

// A signed expiry is "now + TTL". Allow generous slack for test scheduling so
// the assertion stays robust (zero flake budget) while still proving the TTL
// magnitude is correct (upload 900s vs download 300s differ by far more).
const TTL_SLACK_MS = 30_000

describe('files signed-URL TTL + token expiry (e2e)', () => {
  let app: NestFastifyApplication
  let redis: RedisService
  // Held by reference so tests can inspect the signed-URL ledger the service
  // produced. With a mock R2, `r2.configured` is true, so the service takes the
  // R2 (presigned) branch and `expiresAt` is driven by the TTL constants.
  const r2 = new MockR2Client()
  let user: RegisteredUser
  let other: RegisteredUser

  beforeAll(async () => {
    app = await createTestApp({ configure: withMockR2(r2) })
    redis = app.get(RedisService)
    await purgeAuthState(app)
    user = await registerAndLogin(app, 'files-ttl-owner@test.local')
    other = await registerAndLogin(app, 'files-ttl-other@test.local')
  })

  beforeEach(() => {
    r2.reset()
  })

  afterAll(async () => {
    await purgeAuthState(app)
    await app.close()
  })

  async function createUpload(
    owner: RegisteredUser,
    body = { kind: 'avatar' as const, contentType: 'image/png', sizeBytes: 1024 },
  ) {
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/files/upload-url')
      .set('authorization', `Bearer ${owner.accessToken}`)
      .send(body)
      .expect(201)
    return res.body as {
      key: string
      uploadUrl: string
      method: string
      headers: Record<string, string>
      expiresAt: string
    }
  }

  it('issues an upload URL whose expiresAt reflects UPLOAD_TTL_SECONDS', async () => {
    const before = Date.now()
    const upload = await createUpload(user)
    const after = Date.now()

    const expiresMs = new Date(upload.expiresAt).getTime()
    expect(Number.isNaN(expiresMs)).toBe(false)
    // Within the [now+TTL] window the service computed, with slack on both ends.
    expect(expiresMs).toBeGreaterThanOrEqual(before + UPLOAD_TTL_SECONDS * 1000 - TTL_SLACK_MS)
    expect(expiresMs).toBeLessThanOrEqual(after + UPLOAD_TTL_SECONDS * 1000 + TTL_SLACK_MS)

    // The R2 client was asked to presign with exactly the upload TTL.
    const signed = r2.signed.find((s) => s.kind === 'upload' && s.key === upload.key)
    expect(signed).toBeDefined()
    expect(upload.uploadUrl).toContain(`exp=${UPLOAD_TTL_SECONDS}`)
    expect(upload.method).toBe('PUT')
    expect(signed?.contentLengthLimit).toBe(1024)
  })

  it('issues a download URL whose expiresAt reflects DOWNLOAD_TTL_SECONDS', async () => {
    const upload = await createUpload(user)
    // getDownloadUrl HEADs the object first, so it must exist in the store.
    await r2.putObject(upload.key, pngBytes(), 'image/png')

    const before = Date.now()
    const res = await supertest(app.getHttpServer())
      .get(`/api/v1/files/${upload.key}/url`)
      .set('authorization', `Bearer ${user.accessToken}`)
      .expect(200)
    const after = Date.now()

    const expiresMs = new Date(res.body.expiresAt).getTime()
    expect(Number.isNaN(expiresMs)).toBe(false)
    expect(expiresMs).toBeGreaterThanOrEqual(before + DOWNLOAD_TTL_SECONDS * 1000 - TTL_SLACK_MS)
    expect(expiresMs).toBeLessThanOrEqual(after + DOWNLOAD_TTL_SECONDS * 1000 + TTL_SLACK_MS)

    // The download TTL is materially shorter than the upload TTL.
    expect(expiresMs).toBeLessThan(before + UPLOAD_TTL_SECONDS * 1000)

    const signed = r2.signed.find((s) => s.kind === 'download' && s.key === upload.key)
    expect(signed).toBeDefined()
    expect(res.body.url).toContain(`exp=${DOWNLOAD_TTL_SECONDS}`)
  })

  it('caches the pending-upload token in Redis under the file TTL', async () => {
    const upload = await createUpload(user)
    const pendingKey = `files:pending:${upload.key}`

    const raw = await redis.client.get(pendingKey)
    expect(raw).not.toBeNull()
    const ttl = await redis.client.ttl(pendingKey)
    // TTL is set to UPLOAD_TTL_SECONDS at write time; allow for elapsed seconds.
    expect(ttl).toBeGreaterThan(0)
    expect(ttl).toBeLessThanOrEqual(UPLOAD_TTL_SECONDS)
    expect(ttl).toBeGreaterThan(UPLOAD_TTL_SECONDS - 60)
  })

  it('rejects confirmation once the pending-upload token has expired', async () => {
    const upload = await createUpload(user)
    // The object itself uploaded fine and HEAD would pass...
    await r2.putObject(upload.key, pngBytes(), 'image/png')

    // ...but simulate the upload-token TTL lapsing by evicting the cached entry.
    const pendingKey = `files:pending:${upload.key}`
    const deleted = await redis.del(pendingKey)
    expect(deleted).toBe(1)

    await supertest(app.getHttpServer())
      .post('/api/v1/files/uploaded')
      .set('authorization', `Bearer ${user.accessToken}`)
      .send({ key: upload.key })
      .expect(404)
  })

  it('confirms successfully while the pending-upload token is still live', async () => {
    const upload = await createUpload(user)
    await r2.putObject(upload.key, pngBytes(), 'image/png')

    await supertest(app.getHttpServer())
      .post('/api/v1/files/uploaded')
      .set('authorization', `Bearer ${user.accessToken}`)
      .send({ key: upload.key })
      .expect(201)
      .expect((res) => {
        expect(res.body).toEqual({ ok: true, scanQueued: true })
      })
  })

  it('denies a download URL for another users key (ownership)', async () => {
    const upload = await createUpload(user)
    await r2.putObject(upload.key, pngBytes(), 'image/png')

    await supertest(app.getHttpServer())
      .get(`/api/v1/files/${upload.key}/url`)
      .set('authorization', `Bearer ${other.accessToken}`)
      .expect(403)
  })

  it('deletes an uploaded image when magic bytes do not match the declared MIME', async () => {
    const upload = await createUpload(user)
    await r2.putObject(upload.key, Buffer.alloc(1024, 0x78), 'image/png')

    await supertest(app.getHttpServer())
      .post('/api/v1/files/uploaded')
      .set('authorization', `Bearer ${user.accessToken}`)
      .send({ key: upload.key })
      .expect(415)

    expect(r2.store.has(upload.key)).toBe(false)
  })
})
