import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { PrismaClient } from '@prisma/client'

/**
 * Application-wide Prisma client.
 *
 * Phase 1 ships this as a thin wrapper around PrismaClient with NestJS
 * lifecycle hooks. Phase 2 wires it via DI; Phase 11b layers the soft-delete
 * extension (see prisma/extensions/soft-delete.ts).
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name)

  async onModuleInit(): Promise<void> {
    await this.$connect()
    this.logger.log('Prisma connected.')
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect()
    this.logger.log('Prisma disconnected.')
  }
}
