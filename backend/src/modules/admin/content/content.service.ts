import { Injectable } from '@nestjs/common'
import { CommunityPostStatus } from '@prisma/client'
import { BusinessException } from '../../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../../common/errors/error-codes.js'
import { PrismaService } from '../../../prisma/prisma.service.js'

export interface ModeratedPost {
  id: string
  status: CommunityPostStatus
  title: string
  authorId: string
}

/** Community-content moderation. */
@Injectable()
export class AdminContentService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Moderation queue. `PostReport` is not in the schema yet (planned for a
   * Phase 7 amendment) — return an empty queue until it ships.
   * TODO(phase-7): read from `PostReport` once the user-reporting flow lands.
   */
  listReports(): { data: never[]; note: string } {
    return { data: [], note: 'PostReport model not yet shipped; queue is empty.' }
  }

  /**
   * AI-generated content flagged by the Phase 5 content filter. No persisted
   * signal table exists yet — return empty until the filter writes one.
   * TODO(phase-5): surface AI content-filter hits here.
   */
  listAiFlags(): { data: never[]; note: string } {
    return { data: [], note: 'AI content-filter signal not yet persisted; nothing to show.' }
  }

  async setPostStatus(
    postId: string,
    status: CommunityPostStatus,
  ): Promise<{ before: ModeratedPost; after: ModeratedPost }> {
    const post = await this.prisma.communityPost.findUnique({ where: { id: postId } })
    if (!post) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Community post not found',
      })
    }
    const before: ModeratedPost = {
      id: post.id,
      status: post.status,
      title: post.title,
      authorId: post.authorId,
    }
    const updated = await this.prisma.communityPost.update({
      where: { id: postId },
      data: { status },
    })
    return {
      before,
      after: {
        id: updated.id,
        status: updated.status,
        title: updated.title,
        authorId: updated.authorId,
      },
    }
  }
}
