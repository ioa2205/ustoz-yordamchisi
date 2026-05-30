import { Injectable } from '@nestjs/common'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { EnvService } from '../../config/env.service.js'
import { PrismaService } from '../../prisma/prisma.service.js'

@Injectable()
export class ClassScribeConsentService {
  constructor(
    private readonly env: EnvService,
    private readonly prisma: PrismaService,
  ) {}

  getActiveConsentVersion(): string {
    return this.env.get('CLASS_SCRIBE_CONSENT_VERSION')
  }

  async requireConsent(sessionId: string): Promise<void> {
    const consent = await this.prisma.classSessionConsent.findFirst({
      where: { sessionId, studentId: null, revokedAt: null },
      select: { id: true },
    })
    if (!consent) {
      throw new BusinessException({
        status: 403,
        code: ErrorCodes.FORBIDDEN,
        message: 'Teacher consent is required before using Class Scribe',
      })
    }
  }

  async redactChunks(sessionId: string, studentId: string): Promise<void> {
    await this.prisma.transcriptChunk.updateMany({
      where: { sessionId },
      data: {
        needsRedaction: true,
        excludedFromSummary: true,
      },
    })
    await this.prisma.activityLog.create({
      data: {
        action: 'class_scribe.consent_revoked',
        targetType: 'Student',
        targetId: studentId,
        details: { sessionId, redaction: 'marked_all_session_chunks_v1' },
      },
    })
  }
}
