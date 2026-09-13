/** Helpers shared by Phase 15 content features (lessons/resources/presentations/quizzes). */

export function getFromCacheList<T>(
  pages: ReadonlyArray<{ items?: unknown[] | undefined }> | undefined,
): T[] {
  if (!pages) return []
  const out: T[] = []
  for (const page of pages) {
    if (Array.isArray(page.items)) {
      for (const item of page.items) out.push(item as T)
    }
  }
  return out
}
