import type { CursorPage, Paginated } from '@app/types'

/**
 * Classroom-domain list endpoints return `{ data, pageInfo: { nextCursor } }`.
 * The rest of the frontend (and `getFromCacheList`) expects the `Paginated<T>`
 * contract (`{ items, pageInfo: { nextCursor, hasMore } }`). Normalize at the
 * hook boundary so UI code can rely on a single shape.
 */
export function toPage<T>(res: CursorPage<T>): Paginated<T> {
  return {
    items: res.data,
    pageInfo: {
      nextCursor: res.pageInfo.nextCursor,
      hasMore: Boolean(res.pageInfo.nextCursor),
    },
  }
}

/**
 * `getNextPageParam` reader tolerant of both pagination envelopes. Content
 * endpoints (lessons, library, resources, presentations, quizzes) return a FLAT
 * `{ items, nextCursor }`; classroom-domain endpoints return
 * `{ pageInfo: { nextCursor } }`. The hand-authored OpenAPI stub types both as
 * `Paginated` (pageInfo only), so `last.pageInfo.nextCursor` throws on the flat
 * shape and silently wedges the infinite query in a permanent loading state.
 * Read whichever the runtime actually provides.
 */
export function nextCursorParam(page: unknown): string | undefined {
  const p = page as {
    nextCursor?: string | null
    pageInfo?: { nextCursor?: string | null } | null
  } | null
  return p?.pageInfo?.nextCursor ?? p?.nextCursor ?? undefined
}
