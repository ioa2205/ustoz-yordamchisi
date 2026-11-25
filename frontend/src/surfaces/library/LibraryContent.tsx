'use client'

import '@/styles/desk-library.css'
import type { LibrarySummary } from '@app/zod-schemas/library'
import type { ShelfKindFilter } from './library-model'
import { KindChips } from './parts/KindChips'
import { ShelfFilters } from './parts/ShelfFilters'
import { ShelfGrid } from './parts/ShelfGrid'
import { ShelfHeader } from './parts/ShelfHeader'

export interface LibraryContentProps {
  status: 'loading' | 'error' | 'ready'
  items: LibrarySummary[]
  kind: ShelfKindFilter
  onKindChange: (next: ShelfKindFilter) => void
  q: string
  onQChange: (next: string) => void
  subject: string
  onSubjectChange: (next: string) => void
  subjects: readonly string[]
  gradeLevel: string
  onGradeLevelChange: (next: string) => void
  fav: boolean
  onFavChange: (next: boolean) => void
  hasNextPage: boolean
  isFetchingNextPage: boolean
  onLoadMore: () => void
  onRetry: () => void
  onToggleFavorite: (item: LibrarySummary) => void
  onDelete: (item: LibrarySummary) => void
  onCreate: () => void
  onClearFilters: () => void
}

export function LibraryContent({
  status,
  items,
  kind,
  onKindChange,
  q,
  onQChange,
  subject,
  onSubjectChange,
  subjects,
  gradeLevel,
  onGradeLevelChange,
  fav,
  onFavChange,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  onRetry,
  onToggleFavorite,
  onDelete,
  onCreate,
  onClearFilters,
}: LibraryContentProps) {
  const isFiltered = Boolean(q.trim() || subject || gradeLevel || fav || kind !== 'all')

  return (
    <div className="yd-library">
      <ShelfHeader selectedKind={kind === 'all' ? null : kind} onCreate={onCreate} />

      <div className="yd-shelf-controls">
        <KindChips value={kind} onChange={onKindChange} />
        <ShelfFilters
          q={q}
          onQChange={onQChange}
          subject={subject}
          onSubjectChange={onSubjectChange}
          subjects={subjects}
          gradeLevel={gradeLevel}
          onGradeLevelChange={onGradeLevelChange}
          fav={fav}
          onFavChange={onFavChange}
        />
      </div>

      <ShelfGrid
        status={status}
        items={items}
        isFiltered={isFiltered}
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        onLoadMore={onLoadMore}
        onRetry={onRetry}
        onToggleFavorite={onToggleFavorite}
        onDelete={onDelete}
        onCreate={onCreate}
        onClearFilters={onClearFilters}
      />
    </div>
  )
}
