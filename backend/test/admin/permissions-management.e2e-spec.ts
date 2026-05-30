import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { Role } from '@prisma/client'
import { createTestApp } from '../helpers/create-test-app.js'
import { registerAndLogin } from '../helpers/auth.helpers.js'
import { auth, createAdmin, purgeAdminState } from '../helpers/admin.helpers.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'
import { PermissionService } from '../../src/common/rbac/permission.service.js'

const BASE = '/api/v1/admin/permissions'
const USERS = '/api/v1/admin/users'

/**
 * Phase 11b — admin permissions management surface.
 *
 * Complements `permissions.e2e-spec.ts` (which covers grant gating + expiry):
 * this file exercises the catalogue/role-mapping reads, the `updateRole`
 * replace-set write, the full grant lifecycle (create → list active → revoke),
 * the explicit revoke-then-denied gating path, and authz negatives.
 *
 * IMPORTANT: `RolePermission` is seeded *reference* data that `resetDb` /
 * `purgeAdminState` deliberately preserve. The role-update test therefore
 * snapshots the target role's keys and restores them in a `finally` so it
 * never leaks mutated mappings into other specs that share this Postgres.
 */
describe('Admin permissions management (e2e)', () => {
  let app: NestFastifyApplication
  let prisma: PrismaService

  beforeAll(async () => {
    app = await createTestApp()
    prisma = app.get(PrismaService)
  })
  beforeEach(async () => {
    await purgeAdminState(app)
  })
  afterAll(async () => {
    await app.close()
  })

  const futureIso = (ms: number): string => new Date(Date.now() + ms).toISOString()

  // ─── Catalogue + role-mapping reads ──────────────────────────────────────

  it('lists the permission catalogue grouped by category', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const res = await supertest(app.getHttpServer()).get(BASE).set(...auth(admin.accessToken))

    expect(res.status).toBe(200)
    expect(Array.isArray(res.body)).toBe(true)
    expect(res.body.length).toBeGreaterThan(0)

    const cat = res.body[0]
    expect(typeof cat.category).toBe('string')
    expect(Array.isArray(cat.permissions)).toBe(true)

    // Flatten and confirm a known seeded key + its shape are present.
    const allKeys = res.body.flatMap((c: { permissions: { key: string }[] }) =>
      c.permissions.map((p) => p.key),
    )
    expect(allKeys).toContain('users:read')
    expect(allKeys).toContain('grants:create')

    const entry = res.body
      .flatMap((c: { permissions: { key: string; description: string }[] }) => c.permissions)
      .find((p: { key: string }) => p.key === 'users:read')
    expect(entry).toBeDefined()
    expect(typeof entry.description).toBe('string')
  })

  it('lists role -> permission mappings for every role', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const res = await supertest(app.getHttpServer())
      .get(`${BASE}/roles`)
      .set(...auth(admin.accessToken))

    expect(res.status).toBe(200)
    const roles = res.body.map((m: { role: string }) => m.role)
    // Every enum role appears, even ones with an empty bundle (TEACHER/STUDENT).
    for (const r of Object.values(Role)) {
      expect(roles).toContain(r)
    }

    const support = res.body.find((m: { role: string }) => m.role === 'SUPPORT')
    expect(support).toBeDefined()
    expect(Array.isArray(support.permissionKeys)).toBe(true)
    expect(support.permissionKeys).toContain('users:read')

    const teacher = res.body.find((m: { role: string }) => m.role === 'TEACHER')
    expect(teacher.permissionKeys).toEqual([])
  })

  // ─── updateRole (replace permission set) ─────────────────────────────────

  it('replaces a role permission set, then restores it', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const targetRole = Role.PRODUCT_VIEWER

    const before = await prisma.rolePermission.findMany({
      where: { role: targetRole },
      select: { permissionKey: true },
    })
    const originalKeys = before.map((r) => r.permissionKey)

    try {
      const newKeys = ['users:read', 'audit:read']
      const res = await supertest(app.getHttpServer())
        .patch(`${BASE}/roles/${targetRole}`)
        .set(...auth(admin.accessToken))
        .send({ permissionKeys: newKeys })

      expect(res.status).toBe(200)
      expect(res.body.role).toBe(targetRole)
      expect([...res.body.permissionKeys].sort()).toEqual([...newKeys].sort())

      // Persisted to the DB.
      const persisted = await prisma.rolePermission.findMany({
        where: { role: targetRole },
        select: { permissionKey: true },
      })
      expect(persisted.map((r) => r.permissionKey).sort()).toEqual([...newKeys].sort())

      // Reflected through the read endpoint too.
      const list = await supertest(app.getHttpServer())
        .get(`${BASE}/roles`)
        .set(...auth(admin.accessToken))
      const mapping = list.body.find((m: { role: string }) => m.role === targetRole)
      expect([...mapping.permissionKeys].sort()).toEqual([...newKeys].sort())
    } finally {
      // Restore the seeded mapping so other (shared-DB) specs are unaffected.
      await prisma.$transaction([
        prisma.rolePermission.deleteMany({ where: { role: targetRole } }),
        prisma.rolePermission.createMany({
          data: originalKeys.map((permissionKey) => ({ role: targetRole, permissionKey })),
        }),
      ])
      app.get(PermissionService).invalidateRole(targetRole)
    }
  })

  it('clears a role permission set with an empty array, then restores it', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const targetRole = Role.PRODUCT_VIEWER

    const before = await prisma.rolePermission.findMany({
      where: { role: targetRole },
      select: { permissionKey: true },
    })
    const originalKeys = before.map((r) => r.permissionKey)
    expect(originalKeys.length).toBeGreaterThan(0) // sanity: role normally has perms

    try {
      const res = await supertest(app.getHttpServer())
        .patch(`${BASE}/roles/${targetRole}`)
        .set(...auth(admin.accessToken))
        .send({ permissionKeys: [] })

      expect(res.status).toBe(200)
      expect(res.body.permissionKeys).toEqual([])

      const persisted = await prisma.rolePermission.count({ where: { role: targetRole } })
      expect(persisted).toBe(0)
    } finally {
      await prisma.$transaction([
        prisma.rolePermission.deleteMany({ where: { role: targetRole } }),
        prisma.rolePermission.createMany({
          data: originalKeys.map((permissionKey) => ({ role: targetRole, permissionKey })),
        }),
      ])
      app.get(PermissionService).invalidateRole(targetRole)
    }
  })

  it('rejects updating a role with an unknown permission key (422)', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const res = await supertest(app.getHttpServer())
      .patch(`${BASE}/roles/${Role.SUPPORT}`)
      .set(...auth(admin.accessToken))
      .send({ permissionKeys: ['users:read', 'does:not_exist'] })

    expect(res.status).toBe(422)
    expect(res.body.error.code).toBe('BUSINESS_RULE_VIOLATION')
    expect(res.body.error.details.unknown).toContain('does:not_exist')

    // Nothing mutated: SUPPORT still has its seeded read perm.
    const still = await prisma.rolePermission.count({
      where: { role: Role.SUPPORT, permissionKey: 'users:read' },
    })
    expect(still).toBe(1)
  })

  it('rejects updating an unknown role (400)', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const res = await supertest(app.getHttpServer())
      .patch(`${BASE}/roles/NOT_A_ROLE`)
      .set(...auth(admin.accessToken))
      .send({ permissionKeys: [] })

    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
  })

  it('rejects an invalid update body (400)', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const res = await supertest(app.getHttpServer())
      .patch(`${BASE}/roles/${Role.SUPPORT}`)
      .set(...auth(admin.accessToken))
      .send({ permissionKeys: 'not-an-array' })

    expect(res.status).toBe(400)
  })

  // ─── Grant lifecycle: create → list active → revoke ──────────────────────

  it('creates a grant, lists it as active, then revokes it', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const teacher = await registerAndLogin(app)

    const created = await supertest(app.getHttpServer())
      .post(`${BASE}/grants`)
      .set(...auth(admin.accessToken))
      .send({
        granteeId: teacher.userId,
        permissionKey: 'users:read',
        expiresAt: futureIso(60 * 60 * 1000),
        reason: 'temporary support access',
      })

    expect(created.status).toBe(200) // @HttpCode(200) on POST grants
    expect(created.body.granteeId).toBe(teacher.userId)
    expect(created.body.granteeEmail).toBe(teacher.email)
    expect(created.body.permissionKey).toBe('users:read')
    expect(created.body.reason).toBe('temporary support access')
    expect(created.body.granterId).toBe(admin.userId)
    expect(created.body.revokedAt).toBeNull()
    expect(typeof created.body.id).toBe('string')
    const grantId: string = created.body.id

    // Appears in the active-grants list.
    const active = await supertest(app.getHttpServer())
      .get(`${BASE}/grants/active`)
      .set(...auth(admin.accessToken))
    expect(active.status).toBe(200)
    const found = active.body.find((g: { id: string }) => g.id === grantId)
    expect(found).toBeDefined()
    expect(found.granteeEmail).toBe(teacher.email)

    // Revoke it.
    const revoked = await supertest(app.getHttpServer())
      .delete(`${BASE}/grants/${grantId}`)
      .set(...auth(admin.accessToken))
    expect(revoked.status).toBe(200) // @HttpCode(200) on DELETE grants
    expect(revoked.body.id).toBe(grantId)
    expect(revoked.body.revokedAt).not.toBeNull()

    // No longer active.
    const afterRevoke = await supertest(app.getHttpServer())
      .get(`${BASE}/grants/active`)
      .set(...auth(admin.accessToken))
    expect(afterRevoke.body.some((g: { id: string }) => g.id === grantId)).toBe(false)
  })

  it('a granted permission unlocks a gated endpoint and is denied after revoke', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const teacher = await registerAndLogin(app)

    // Baseline: a plain TEACHER lacks users:read.
    let res = await supertest(app.getHttpServer()).get(USERS).set(...auth(teacher.accessToken))
    expect(res.status).toBe(403)
    expect(res.body.error.code).toBe('FORBIDDEN')

    // Grant users:read.
    const grant = await supertest(app.getHttpServer())
      .post(`${BASE}/grants`)
      .set(...auth(admin.accessToken))
      .send({
        granteeId: teacher.userId,
        permissionKey: 'users:read',
        expiresAt: futureIso(60 * 60 * 1000),
        reason: 'unlock check',
      })
    expect(grant.status).toBe(200)
    const grantId: string = grant.body.id

    // Now the gated endpoint is reachable.
    res = await supertest(app.getHttpServer()).get(USERS).set(...auth(teacher.accessToken))
    expect(res.status).toBe(200)

    // Revoke via the API — gating must close again (createGrant/revokeGrant
    // both publish a cache invalidation, so no TTL wait is needed).
    const revoked = await supertest(app.getHttpServer())
      .delete(`${BASE}/grants/${grantId}`)
      .set(...auth(admin.accessToken))
    expect(revoked.status).toBe(200)

    res = await supertest(app.getHttpServer()).get(USERS).set(...auth(teacher.accessToken))
    expect(res.status).toBe(403)
  })

  // ─── Grant negatives ─────────────────────────────────────────────────────

  it('rejects a grant for an unknown grantee (404)', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const res = await supertest(app.getHttpServer())
      .post(`${BASE}/grants`)
      .set(...auth(admin.accessToken))
      .send({
        granteeId: 'non-existent-user-id',
        permissionKey: 'users:read',
        expiresAt: futureIso(60 * 60 * 1000),
        reason: 'ghost grantee',
      })
    expect(res.status).toBe(404)
    expect(res.body.error.code).toBe('NOT_FOUND')
  })

  it('rejects a grant for an unknown permission key (422)', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const teacher = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .post(`${BASE}/grants`)
      .set(...auth(admin.accessToken))
      .send({
        granteeId: teacher.userId,
        permissionKey: 'does:not_exist',
        expiresAt: futureIso(60 * 60 * 1000),
        reason: 'bad key',
      })
    expect(res.status).toBe(422)
    expect(res.body.error.code).toBe('BUSINESS_RULE_VIOLATION')
  })

  it('rejects a grant whose expiry is in the past (422)', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const teacher = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .post(`${BASE}/grants`)
      .set(...auth(admin.accessToken))
      .send({
        granteeId: teacher.userId,
        permissionKey: 'users:read',
        expiresAt: new Date(Date.now() - 60 * 1000).toISOString(),
        reason: 'already expired',
      })
    expect(res.status).toBe(422)
    expect(res.body.error.code).toBe('BUSINESS_RULE_VIOLATION')
  })

  it('rejects an invalid grant body (400)', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const teacher = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .post(`${BASE}/grants`)
      .set(...auth(admin.accessToken))
      .send({
        granteeId: teacher.userId,
        permissionKey: 'users:read',
        expiresAt: futureIso(60 * 60 * 1000),
        reason: '', // fails .min(1) after trim
      })
    expect(res.status).toBe(400)
  })

  it('returns 404 when revoking a non-existent grant', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const res = await supertest(app.getHttpServer())
      .delete(`${BASE}/grants/non-existent-grant-id`)
      .set(...auth(admin.accessToken))
    expect(res.status).toBe(404)
    expect(res.body.error.code).toBe('NOT_FOUND')
  })

  it('returns 409 when revoking an already-revoked grant', async () => {
    const admin = await createAdmin(app, 'SUPERADMIN')
    const teacher = await registerAndLogin(app)

    const created = await supertest(app.getHttpServer())
      .post(`${BASE}/grants`)
      .set(...auth(admin.accessToken))
      .send({
        granteeId: teacher.userId,
        permissionKey: 'users:read',
        expiresAt: futureIso(60 * 60 * 1000),
        reason: 'double revoke',
      })
    const grantId: string = created.body.id

    const first = await supertest(app.getHttpServer())
      .delete(`${BASE}/grants/${grantId}`)
      .set(...auth(admin.accessToken))
    expect(first.status).toBe(200)

    const second = await supertest(app.getHttpServer())
      .delete(`${BASE}/grants/${grantId}`)
      .set(...auth(admin.accessToken))
    expect(second.status).toBe(409)
    expect(second.body.error.code).toBe('CONFLICT')
  })

  // ─── Authz negatives ─────────────────────────────────────────────────────

  it('denies a plain teacher from reading the catalogue (needs audit:read)', async () => {
    const teacher = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer()).get(BASE).set(...auth(teacher.accessToken))
    expect(res.status).toBe(403)
    expect(res.body.error.code).toBe('FORBIDDEN')
  })

  it('denies a plain teacher from creating a grant (needs grants:create)', async () => {
    const teacher = await registerAndLogin(app)
    const victim = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .post(`${BASE}/grants`)
      .set(...auth(teacher.accessToken))
      .send({
        granteeId: victim.userId,
        permissionKey: 'users:read',
        expiresAt: futureIso(60 * 60 * 1000),
        reason: 'unauthorized grant attempt',
      })
    expect(res.status).toBe(403)
    expect(res.body.error.code).toBe('FORBIDDEN')
  })

  it('denies an unauthenticated request', async () => {
    const res = await supertest(app.getHttpServer()).get(`${BASE}/roles`)
    expect(res.status).toBe(401)
  })
})
