import { readFile } from 'node:fs/promises'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { Locale } from '@prisma/client'
import supertest from 'supertest'
import { assertSafeOutboundUrl } from '../../src/common/security/assert-safe-outbound-url.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'
import { createTestApp } from '../helpers/create-test-app.js'
import { parseCookies, purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'

describe('OWASP Top 10 security regressions', () => {
  let app: NestFastifyApplication
  let prisma: PrismaService

  beforeAll(async () => {
    app = await createTestApp()
    prisma = app.get(PrismaService)
  })

  beforeEach(async () => {
    await prisma.classroom.deleteMany({})
    await prisma.lessonPlan.deleteMany({})
    await purgeAuthState(app)
  })

  afterAll(async () => {
    await purgeAuthState(app)
    await app.close()
  })

  it('A01: user B cannot read user A classroom', async () => {
    const owner = await registerAndLogin(app)
    const intruder = await registerAndLogin(app)
    const classroom = await prisma.classroom.create({
      data: { teacherId: owner.userId, name: 'Owner class', subject: 'Math' },
    })

    await supertest(app.getHttpServer())
      .get(`/api/v1/classrooms/${classroom.id}`)
      .set('authorization', `Bearer ${intruder.accessToken}`)
      .expect(403)
  })

  it('A02: OAuth tokens use a Bytes ciphertext column', async () => {
    const schema = await repoFile('backend/prisma/schema.prisma')
    expect(schema).toMatch(/encryptedTokens\s+Bytes/)
    expect(schema).not.toMatch(/encryptedTokens\s+String/)
  })

  it('A03: SQL injection text remains a parameterized search value', async () => {
    const user = await registerAndLogin(app)
    await prisma.lessonPlan.create({
      data: {
        ownerId: user.userId,
        title: 'Safe algebra lesson',
        subject: 'Math',
        language: Locale.EN,
        objectives: [],
        materials: [],
        activities: [],
        promptVersion: 'manual',
        modelUsed: 'manual',
      },
    })

    const res = await supertest(app.getHttpServer())
      .get('/api/v1/library?q=%27%20OR%201%3D1%20--')
      .set('authorization', `Bearer ${user.accessToken}`)
      .expect(200)

    expect(res.body.items).toEqual([])
  })

  it('A04: cookie refresh requires the CSRF double-submit header', async () => {
    const user = await registerAndLogin(app)
    await supertest(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('cookie', `ta_refresh=${user.refreshCookie}; ta_csrf=${user.csrfCookie}`)
      .expect(403)
  })

  it('A05: Helmet and CORS headers are present on public responses', async () => {
    const res = await supertest(app.getHttpServer())
      .get('/health/live')
      .set('origin', 'http://localhost:3000')
      .expect(200)

    expect(res.headers['x-frame-options']).toBe('DENY')
    expect(res.headers['x-content-type-options']).toBe('nosniff')
    expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin')
    expect(res.headers['strict-transport-security']).toContain('preload')
    expect(res.headers.vary).toContain('Origin')
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:3000')
  })

  it('A06: CI fails high dependency audits for Node and Python', async () => {
    const ci = await repoFile('.github/workflows/ci.yml')
    expect(ci).toContain('pnpm audit --audit-level=high')
    expect(ci).toContain('pip-audit')
  })

  it('A07: refresh replay revokes the token family', async () => {
    const user = await registerAndLogin(app)
    const cookie = `ta_refresh=${user.refreshCookie}; ta_csrf=${user.csrfCookie}`
    const rotated = await supertest(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('cookie', cookie)
      .set('x-csrf-token', user.csrfCookie)
      .expect(200)
    const replacement = parseCookies(rotated).ta_refresh

    await supertest(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('cookie', cookie)
      .set('x-csrf-token', user.csrfCookie)
      .expect(401)

    await supertest(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('cookie', `ta_refresh=${replacement}; ta_csrf=${user.csrfCookie}`)
      .set('x-csrf-token', user.csrfCookie)
      .expect(401)
  })

  it('A08: Docker source files contain every approved digest', async () => {
    const lock = JSON.parse(await repoFile('infrastructure/docker-images.lock.json')) as {
      images: Array<{ reference: string }>
    }
    const source = await Promise.all([
      repoFile('backend/Dockerfile'),
      repoFile('ai-service/Dockerfile'),
      repoFile('infrastructure/docker-compose.yml'),
      repoFile('infrastructure/docker-compose.test.yml'),
      repoFile('.github/workflows/ci.yml'),
    ])
    const joined = source.join('\n')
    for (const image of lock.images) expect(joined).toContain(image.reference)
  })

  it('A09: 5xx filter returns requestId and reports to Sentry', async () => {
    const filter = await repoFile('backend/src/common/filters/http-exception.filter.ts')
    expect(filter).toContain('requestId')
    expect(filter).toContain('Sentry.captureException')
  })

  it('A10: outbound URL guard blocks metadata-service SSRF', () => {
    expect(() =>
      assertSafeOutboundUrl('http://169.254.169.254/latest/meta-data', ['169.254.169.254']),
    ).toThrow()
    expect(() =>
      assertSafeOutboundUrl('https://169.254.169.254/latest/meta-data', ['169.254.169.254']),
    ).toThrow()
    expect(assertSafeOutboundUrl('https://www.googleapis.com/calendar', ['www.googleapis.com']).hostname)
      .toBe('www.googleapis.com')
  })
})

async function repoFile(relativePath: string): Promise<string> {
  return readFile(new URL(`../../../${relativePath}`, import.meta.url), 'utf8')
}
