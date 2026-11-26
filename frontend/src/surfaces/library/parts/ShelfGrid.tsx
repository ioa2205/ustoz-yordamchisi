'use client'

import { SearchX } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { LibrarySummary } from '@app/zod-schemas/library'
import { Button } from '@/components/desk/Button'
import { Card } from '@/components/desk/Card'
import { Skeleton } from '@/components/desk/Loading'
import { Empty, Problem } from '@/components/desk/States'
import { CoverCard } from './CoverCard'
import { LoadMore } from './LoadMore'

function CoverStack() {
  return (
    <div className="yd-shelf-stack" aria-hidden="true">
      <span className="yd-shelf-stack-card" data-layer="back">
        <span className="yd-shelf-stack-line" data-accent="sky" />
        <span className="yd-shelf-stack-line" />
      </span>
      <span className="yd-shelf-stack-card" data-layer="mid">
        <span className="yd-shelf-stack-line" data-accent="green" />
        <span className="yd-shelf-stack-line" />
      </span>
      <span className="yd-shelf-stack-card" data-layer="front">
        <span className="yd-shelf-stack-line" data-accent="ink" />
        <span className="yd-shelf-stack-line" />
        <span className="yd-shelf-stack-line" data-short="" />
      </span>
    </div>
  )
}

export function ShelfGrid({
  status,
  items,
  isFiltered,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  onRetry,
  onToggleFavorite,
  onDelete,
  onCreate,
  onClearFilters,
}: {
  status: 'loading' | 'error' | 'ready'
  items: LibrarySummary[]
  isFiltered: boolean
  hasNextPage: boolean
  isFetchingNextPage: boolean
  onLoadMore: () => void
  onRetry: () => void
  onToggleFavorite: (item: LibrarySummary) => void
  onDelete: (item: LibrarySummary) => void
  onCreate: () => void
  onClearFilters: () => void
}) {
  const t = useTranslations('app')

  if (status === 'loading') {
    return (
      <div className="yd-shelf-grid" role="status" aria-label={t('states.loading')}>
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="yd-shelf-skeleton" />
        ))}
      </div>
    )
  }

  if (status === 'error') {
    return (
      <Card>
        <Problem
          title={t('library.errorTitle')}
          body={t('states.errorBody')}
          retryLabel={t('common.retry')}
          onRetry={onRetry}
        />
      </Card>
    )
  }

  if (items.length === 0) {
    if (isFiltered) {
      return (
        <Card>
          <Empty
            icon={<SearchX size={22} strokeWidth={1.75} aria-hidden="true" />}
            title={t('library.noMatchesTitle')}
            body={t('library.noMatchesBody')}
            action={
              <Button tone="quiet" onClick={onClearFilters}>
                {t('library.clearFilters')}
              </Button>
            }
          />
        </Card>
      )
    }

    return (
      <Card>
        <Empty
          mark={<CoverStack />}
          title={t('library.emptyTitle')}
          body={t('library.emptyBody')}
          action={
            <Button tone="assist" onClick={onCreate}>
              {t('library.emptyAction')}
            </Button>
          }
        />
      </Card>
    )
  }

  return (
    <>
      <ul className="yd-shelf-grid" aria-label={t('library.listLabel')}>
        {items.map((item) => (
          <li key={`${item.type}:${item.id}`} className="yd-shelf-item">
            <CoverCard
              item={item}
              onToggleFavorite={onToggleFavorite}
              onDelete={onDelete}
            />
          </li>
        ))}
      </ul>
      <LoadMore
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        onLoadMore={onLoadMore}
      />
    </>
  )
}
