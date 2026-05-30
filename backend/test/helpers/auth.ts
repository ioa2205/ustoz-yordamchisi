import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { Role } from '@prisma/client'
import supertest from 'supertest'
import { PrismaService } from '../../src/prisma/prisma.service.js'
import { registerAndLogin, type RegisteredUser } from './auth.helpers.js'

export interface AuthedUser extends RegisteredUser {
  role: Role
}

/**
 * Registers a fresh user and returns a handle whose `accessToken` is a real JWT
 * carrying `role`.
 *
 * Registration defaults a user to `TEACHER`. For any other role we elevate the
 * row in Postgres and re-login, because the role claim is baked into the JWT at
 * mint time (not read per-request) — the same mechanism `createAdmin` uses,
 * generalised to every {@link Role}.
 */
export async function loginAs(
  app: NestFastifyApplication,
  role: Role = 'TEACHER',
  emailOverride?: string,
): Promise<AuthedUser> {
  const user = await registerAndLogin(app, emailOverride)
  if (role === 'TEACHER') return { ...user, role }

  const prisma = app.get(PrismaService)
  await prisma.user.update({ where: { id: user.userId }, data: { role } })
  const res = await supertest(app.getHttpServer())
    .post('/api/v1/auth/login')
    .send({ email: user.email, password: user.password })
  if (res.status !== 200 && res.status !== 201) {
    throw new Error(
      `loginAs(${role}) re-login failed: ${res.status} ${JSON.stringify(res.body)}`,
    )
  }
  return { ...user, accessToken: res.body.accessToken, role }
}

/** Bearer-auth header tuple for supertest: `.set(...authHeader(token))`. */
export const authHeader = (token: string): [string, string] => [
  'Authorization',
  `Bearer ${token}`,
]

export { registerAndLogin, uniqueEmail, strongPassword, parseCookies } from './auth.helpers.js'
export type { RegisteredUser } from './auth.helpers.js'
