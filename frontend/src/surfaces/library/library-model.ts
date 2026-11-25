import type { LibraryItemType, LibrarySummary } from '@app/zod-schemas/library'
import { kindFromLibraryType, routes, type DocKind } from '@/lib/routes'

export type ShelfKindFilter = 'all' | DocKind

export interface ShelfQuery {
  type: DocKind | null
  q: string
  fav: boolean
}

export const DOC_KIND_ORDER: readonly DocKind[] = ['lesson', 'slides', 'quiz', 'handout']

export const LIBRARY_TYPE_BY_KIND: Record<DocKind, LibraryItemType> = {
  lesson: 'LESSON_PLAN',
  slides: 'PRESENTATION',
  quiz: 'QUIZ',
  handout: 'RESOURCE',
}

export function libraryTypeFromKind(kind: DocKind | null): LibraryItemType | undefined {
  return kind ? LIBRARY_TYPE_BY_KIND[kind] : undefined
}

export function parseDocKind(raw: string | null | undefined): DocKind | null {
  if (!raw) return null
  if (raw === 'lesson' || raw === 'slides' || raw === 'quiz' || raw === 'handout') {
    return raw
  }
  return kindFromLibraryType(raw)
}

export function parseShelfQuery(sp: Pick<URLSearchParams, 'get'>): ShelfQuery {
  const favRaw = sp.get('fav')
  return {
    type: parseDocKind(sp.get('type')),
    q: sp.get('q') ?? '',
    fav: favRaw === '1' || favRaw === 'true',
  }
}

export function shelfQueryToHref(state: ShelfQuery): string {
  const trimmed = state.q.trim()
  return routes.library({
    type: state.type ?? undefined,
    q: trimmed || undefined,
    fav: state.fav || undefined,
  })
}

export function searchParamsFromRecord(
  record: Record<string, string | string[] | undefined>,
): URLSearchParams {
  const sp = new URLSearchParams()
  for (const [key, value] of Object.entries(record)) {
    if (typeof value === 'string') sp.set(key, value)
    else if (Array.isArray(value) && value[0] !== undefined) sp.set(key, value[0])
  }
  return sp
}

export function shelfItemHref(item: Pick<LibrarySummary, 'type' | 'id'>): string {
  const kind = kindFromLibraryType(item.type)
  return kind ? routes.doc(kind, item.id) : routes.library()
}
