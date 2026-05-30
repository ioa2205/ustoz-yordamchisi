import { Injectable, Logger } from '@nestjs/common'
import { type FeatureFlag, Prisma } from '@prisma/client'
import { BusinessException } from '../../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../../common/errors/error-codes.js'
import {
  FEATURE_FLAG_INVALIDATION_CHANNEL,
  FeatureFlagService,
} from '../../../common/feature-flag.service.js'
import { PrismaService } from '../../../prisma/prisma.service.js'
import { RedisService } from '../../../redis/redis.service.js'
import type { UpdateFlagInput } from './flags.schemas.js'
import type { AdminFeatureFlag } from './flags.types.js'

/** Management side of feature flags — CRUD + cache invalidation. */
@Injectable()
export class AdminFlagsService {
  private readonly logger = new Logger(AdminFlagsService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly flags: FeatureFlagService,
  ) {}

  async list(): Promise<AdminFeatureFlag[]> {
    const rows = await this.prisma.featureFlag.findMany({ orderBy: { key: 'asc' } })
    return rows.map((r) => this.serialize(r))
  }

  async get(key: string): Promise<AdminFeatureFlag> {
    return this.serialize(await this.require(key))
  }

  async update(
    key: string,
    patch: UpdateFlagInput,
    adminId: string,
  ): Promise<{ before: AdminFeatureFlag; after: AdminFeatureFlag }> {
    const before = await this.require(key)
    const data: Prisma.FeatureFlagUpdateInput = { updatedBy: { connect: { id: adminId } } }
    if (patch.enabled !== undefined) data.enabled = patch.enabled
    if (patch.rolloutPercent !== undefined) data.rolloutPercent = patch.rolloutPercent
    if (patch.description !== undefined) data.description = patch.description
    if (patch.rolloutCohort !== undefined) {
      data.rolloutCohort = patch.rolloutCohort === null ? Prisma.DbNull : patch.rolloutCohort
    }
    const after = await this.prisma.featureFlag.update({ where: { key }, data })
    await this.invalidate(key)
    return { before: this.serialize(before), after: this.serialize(after) }
  }

  async setKillSwitch(
    key: string,
    enabled: boolean,
    adminId: string,
  ): Promise<{ before: AdminFeatureFlag; after: AdminFeatureFlag }> {
    const before = await this.require(key)
    const after = await this.prisma.featureFlag.update({
      where: { key },
      data: { killSwitch: enabled, updatedBy: { connect: { id: adminId } } },
    })
    await this.invalidate(key)
    return { before: this.serialize(before), after: this.serialize(after) }
  }

  private async require(key: string): Promise<FeatureFlag> {
    const flag = await this.prisma.featureFlag.findUnique({ where: { key } })
    if (!flag) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: `Feature flag not found: ${key}`,
      })
    }
    return flag
  }

  /** Bust the flag cache locally and across instances. */
  private async invalidate(key: string): Promise<void> {
    this.flags.invalidate(key)
    try {
      await this.redis.client.publish(FEATURE_FLAG_INVALIDATION_CHANNEL, key)
    } catch (err) {
      this.logger.warn(
        { err: err instanceof Error ? err.message : String(err) },
        'failed to publish feature-flag invalidation',
      )
    }
  }

  private serialize(flag: FeatureFlag): AdminFeatureFlag {
    return {
      key: flag.key,
      enabled: flag.enabled,
      rolloutPercent: flag.rolloutPercent,
      rolloutCohort: flag.rolloutCohort ?? null,
      killSwitch: flag.killSwitch,
      description: flag.description,
      updatedById: flag.updatedById,
      updatedAt: flag.updatedAt.toISOString(),
      createdAt: flag.createdAt.toISOString(),
    }
  }
}
