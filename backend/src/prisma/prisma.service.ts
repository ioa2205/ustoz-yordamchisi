import { Injectable } from '@nestjs/common'
import { PrismaConnection } from './prisma.connection.js'

/**
 * The client application services inject.
 *
 * Phase 3: this class is the injection token and the type only — Nest never
 * constructs it. `PrismaModule` provides it through `createTenantPrisma`, so
 * what services actually receive is a tenant-scoped proxy over
 * `PrismaConnection`:
 *
 *  - reads on tenant tables run inside an RLS transaction for the request's
 *    scope, so Postgres decides row visibility;
 *  - writes on tenant tables get `schoolId` stamped from that same scope;
 *  - touching a tenant table with no scope established throws.
 *
 * Non-tenant models and raw queries pass through unchanged. Nothing at the
 * call sites had to change, which is why this indirection exists at all.
 */
@Injectable()
export class PrismaService extends PrismaConnection {}
