/** Helpers shared by Phase 15 content features (lessons/resources/presentations/quizzes). */

export function formatRelativeTime(date: string | Date | null | undefined): string {
  if (!date) return ''
  const d = typeof date === 'string' ? new Date(date) : date
  if (Number.isNaN(d.getTime())) return ''
  const diffMs = d.getTime() - Date.now()
  const abs = Math.abs(diffMs)
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ['year', 1000 * 60 * 60 * 24 * 365],
    ['month', 1000 * 60 * 60 * 24 * 30],
    ['week', 1000 * 60 * 60 * 24 * 7],
    ['day', 1000 * 60 * 60 * 24],
    ['hour', 1000 * 60 * 60],
    ['minute', 1000 * 60],
  ]
  for (const [unit, ms] of units) {
    if (abs >= ms || unit === 'minute') {
      return formatter.format(Math.round(diffMs / ms), unit)
    }
  }
  return formatter.format(0, 'minute')
}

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
