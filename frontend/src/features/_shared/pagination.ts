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
