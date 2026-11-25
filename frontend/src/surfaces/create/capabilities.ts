import type { DocKind } from '@/lib/routes'

/**
 * Which kinds the assistant can draft end-to-end today.
 * Flip a kind to `true` when its `POST /<kind>/generate` endpoint stops answering 501 (B11).
 */
export const CAN_DRAFT: Record<DocKind, boolean> = {
  lesson: true,
  slides: false,
  quiz: false,
  handout: false,
}
