import { Global, Module } from '@nestjs/common'
import { PrismaConnection } from './prisma.connection.js'
import { PrismaService } from './prisma.service.js'
import { RlsContextService } from './rls-context.service.js'
import { TenantContextService } from './tenant-context.service.js'
import { createTenantPrisma } from './tenant-prisma.factory.js'

/**
 * Phase 3 wiring.
 *
 * `PrismaConnection` is the real client. `PrismaService` — the token every
 * service injects — is a tenant-scoped proxy over it. `RlsContextService`
 * deliberately takes the raw connection: it opens the transactions the proxy
 * relies on, so routing it through the proxy would recurse.
 */
@Global()
@Module({
  providers: [
    PrismaConnection,
    TenantContextService,
    {
      provide: RlsContextService,
      useFactory: (connection: PrismaConnection) => new RlsContextService(connection),
      inject: [PrismaConnection],
    },
    {
      provide: PrismaService,
      useFactory: (
        connection: PrismaConnection,
        tenant: TenantContextService,
        rls: RlsContextService,
      ) => createTenantPrisma(connection as PrismaService, tenant, rls),
      inject: [PrismaConnection, TenantContextService, RlsContextService],
    },
  ],
  exports: [PrismaService, PrismaConnection, RlsContextService, TenantContextService],
})
export class PrismaModule {}
