import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { Role } from '@prisma/client'
import { getQueueToken } from '@nestjs/bullmq'
import type { Queue } from 'bullmq'
import supertest from 'supertest'
import { PrismaService } from '../../src/prisma/prisma.service.js'
import { QueueName } from '../../src/modules/jobs/queues.js'
import { purgeAuthState, registerAndLogin, type RegisteredUser } from './auth.helpers.js'

export interface AdminUserHandle extends RegisteredUser {
  role: Role
}

/**
 * Registers a user, elevates their role, and re-logs-in so the access token
 * carries the new role (the role is baked into the JWT at mint time).
 */
export async function createAdmin(
  app: NestFastifyApplication,
  role: Role = 'SUPERADMIN',
): Promise<AdminUserHandle> {
  const user = await registerAndLogin(app)
  const prisma = app.get(PrismaService)
  await prisma.user.update({ where: { id: user.userId }, data: { role } })

  const res = await supertest(app.getHttpServer())
    .post('/api/v1/auth/login')
    .send({ email: user.email, password: user.password })
  if (res.status !== 200 && res.status !== 201) {
    throw new Error(`admin re-login failed: ${res.status} ${JSON.stringify(res.body)}`)
  }
  return { ...user, accessToken: res.body.accessToken, role }
}

/**
 * Drains the in-process `admin` BullMQ queue and waits for any active job to
 * settle. Under `WORKER_MODE=both` a queued bulk-action job writes audit rows
 * asynchronously; without this wait those writes race the cleanup below and
 * orphan `AdminAuditLog` FKs to users that are about to be deleted.
 */
async function drainAdminQueue(app: NestFastifyApplication): Promise<void> {
  let queue: Queue
  try {
    queue = app.get<Queue>(getQueueToken(QueueName.Admin), { strict: false })
  } catch {
    return // queue not registered in this app instance
  }
  await queue.drain(true)
  const deadline = Date.now() + 15_000
  while (Date.now() < deadline) {
    if ((await queue.getActiveCount()) === 0) break
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
}

/**
 * Clears admin-owned tables (which hold `Restrict` FKs to `User`) before the
 * shared `purgeAuthState` removes the test users. `purgeAuthState` itself
 * truncates `AdminAuditLog`, so it is not repeated here.
 */
export async function purgeAdminState(app: NestFastifyApplication): Promise<void> {
  const prisma = app.get(PrismaService)
  await drainAdminQueue(app)
  await prisma.impersonationSession.deleteMany({})
  await prisma.adminGrant.deleteMany({})
  await prisma.userNote.deleteMany({})
  await prisma.adminSavedView.deleteMany({})
  await prisma.dataSubjectRequest.deleteMany({})
  await purgeAuthState(app)
}

/** Bearer-auth a supertest request. */
export const auth = (token: string): [string, string] => ['Authorization', `Bearer ${token}`]
