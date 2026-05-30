import { Injectable, Logger } from '@nestjs/common'
import { createHash, randomInt } from 'node:crypto'
import { BusinessException } from '../../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../../common/errors/error-codes.js'
import { PrismaService } from '../../../prisma/prisma.service.js'
import { RedisService } from '../../../redis/redis.service.js'
import { UserRepository } from '../repositories/user.repository.js'

const CODE_TTL_SECONDS = 5 * 60
const MAX_ATTEMPTS = 5
const THROTTLE_PREFIX = 'phone:throttle:'
const THROTTLE_TTL_SECONDS = 60 // one code per minute per phone

@Injectable()
export class PhoneVerificationService {
  private readonly logger = new Logger(PhoneVerificationService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly users: UserRepository,
  ) {}

  async sendCode(phoneE164: string): Promise<{ sentAt: string }> {
    const throttleKey = `${THROTTLE_PREFIX}${phoneE164}`
    const count = await this.redis.incrWithTtl(throttleKey, THROTTLE_TTL_SECONDS)
    if (count > 1) {
      throw new BusinessException({
        status: 429,
        code: ErrorCodes.RATE_LIMITED,
        message: 'Please wait before requesting another code',
      })
    }

    const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
    const codeHash = this.hashCode(code)
    const expiresAt = new Date(Date.now() + CODE_TTL_SECONDS * 1000)
    await this.prisma.phoneVerification.create({
      data: { phoneE164, codeHash, expiresAt },
    })

    // Phase 11/notifications swaps this for the Eskiz adapter.
    this.logger.log({ phoneE164, code }, 'phone verification code (dev stub)')
    return { sentAt: new Date().toISOString() }
  }

  async verifyAndLink(userId: string, phoneE164: string, code: string): Promise<void> {
    const codeHash = this.hashCode(code)
    const now = new Date()
    const row = await this.prisma.phoneVerification.findFirst({
      where: {
        phoneE164,
        verifiedAt: null,
        usedAt: null,
        expiresAt: { gt: now },
      },
      orderBy: { createdAt: 'desc' },
    })
    if (!row) {
      throw new BusinessException({
        status: 400,
        code: ErrorCodes.PHONE_CODE_EXPIRED,
        message: 'No active verification code for this phone',
      })
    }
    if (row.attempts >= MAX_ATTEMPTS) {
      throw new BusinessException({
        status: 429,
        code: ErrorCodes.PHONE_CODE_TOO_MANY_ATTEMPTS,
        message: 'Too many attempts for this code',
      })
    }
    if (row.codeHash !== codeHash) {
      await this.prisma.phoneVerification.update({
        where: { id: row.id },
        data: { attempts: { increment: 1 } },
      })
      throw new BusinessException({
        status: 400,
        code: ErrorCodes.PHONE_CODE_INVALID,
        message: 'Verification code is incorrect',
      })
    }

    await this.prisma.phoneVerification.update({
      where: { id: row.id },
      data: { verifiedAt: now, usedAt: now },
    })
    await this.users.linkPhone(userId, phoneE164)
  }

  private hashCode(code: string): string {
    // SHA-256 (not bcrypt) is sufficient for a 6-digit code with a 5-minute
    // TTL and 5-attempt cap: brute-force is bounded by attempts, not cost.
    return createHash('sha256').update(code).digest('hex')
  }
}
