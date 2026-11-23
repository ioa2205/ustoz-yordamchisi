'use client'

import { Plus, SearchX, Users } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  Button,
  Card,
  Empty,
  LoadingRows,
  PageHead,
  Problem,
  SearchBox,
  Segmented,
} from '@/components/desk'
import type { WidgetStatus } from '@/components/dashboard/model'
import { ClassCover, type ClassCoverData } from './parts/ClassCover'

export type ClassesShelf = 'active' | 'archived'

export interface ClassesContentProps {
  shelf: ClassesShelf
  onShelfChange: (shelf: ClassesShelf) => void
  search: string
  onSearchChange: (value: string) => void
  status: WidgetStatus
  items: ClassCoverData[]
  activeCount?: number | undefined
  archivedCount?: number | undefined
  hasMore: boolean
  loadingMore: boolean
  onLoadMore: () => void
  onRetry: () => void
  onOpenCreate: () => void
}

export function ClassesContent({
  shelf,
  onShelfChange,
  search,
  onSearchChange,
  status,
  items,
  activeCount,
  archivedCount,
  hasMore,
  loadingMore,
  onLoadMore,
  onRetry,
  onOpenCreate,
}: ClassesContentProps) {
  const t = useTranslations('app')
  const trimmedSearch = search.trim()

  let body
  if (status === 'loading') {
    body = (
      <Card>
        <LoadingRows rows={4} label={t('common.loading')} />
      </Card>
    )
  } else if (status === 'error') {
    body = (
      <Card>
        <Problem
          title={t('classes.index.errorTitle')}
          retryLabel={t('common.retry')}
          onRetry={onRetry}
        />
      </Card>
    )
  } else if (items.length === 0) {
    if (trimmedSearch) {
      body = (
        <Card>
          <Empty
            icon={<SearchX size={22} strokeWidth={1.75} />}
            title={t('classes.index.noResultsTitle')}
            body={t('classes.index.noResultsBody')}
            action={
              <Button tone="quiet" onClick={() => onSearchChange('')}>
                {t('classes.index.clearSearch')}
              </Button>
            }
          />
        </Card>
      )
    } else if (shelf === 'archived') {
      body = (
        <Card>
          <Empty
            icon={<Users size={22} strokeWidth={1.75} />}
            title={t('classes.index.archiveEmptyTitle')}
            body={t('classes.index.archiveEmptyBody')}
          />
        </Card>
      )
    } else {
      body = (
        <Card>
          <Empty
            icon={<Users size={22} strokeWidth={1.75} />}
            title={t('classes.index.emptyTitle')}
            body={t('classes.index.emptyBody')}
            action={
              <Button
                tone="primary"
                icon={<Plus size={16} strokeWidth={1.75} aria-hidden="true" />}
                onClick={onOpenCreate}
              >
                {t('classes.index.addClass')}
              </Button>
            }
          />
        </Card>
      )
    }
  } else {
    body = (
      <>
        <div className="yd-classes-grid">
          {items.map((item) => (
            <ClassCover key={item.classroom.id} item={item} />
          ))}
        </div>
        {hasMore ? (
          <div className="yd-classes-loadmore">
            <Button tone="quiet" loading={loadingMore} onClick={onLoadMore}>
              {t('classes.index.loadMore')}
            </Button>
          </div>
        ) : null}
      </>
    )
  }

  return (
    <div className="yd-classes">
      <PageHead
        title={t('classes.index.title')}
        soft={t('classes.index.soft')}
        actions={
          <Button
            tone="primary"
            icon={<Plus size={16} strokeWidth={1.75} aria-hidden="true" />}
            onClick={onOpenCreate}
          >
            {t('classes.index.addClass')}
          </Button>
        }
      />

      <div className="yd-classes-toolbar">
        <Segmented
          label={t('classes.index.stateLabel')}
          value={shelf}
          onChange={onShelfChange}
          options={[
            {
              value: 'active',
              label: t('classes.index.active'),
              ...(activeCount !== undefined ? { count: activeCount } : {}),
            },
            {
              value: 'archived',
              label: t('classes.index.archived'),
              ...(archivedCount !== undefined ? { count: archivedCount } : {}),
            },
          ]}
        />
        <SearchBox
          value={search}
          onChange={onSearchChange}
          placeholder={t('classes.index.searchPlaceholder')}
          clearLabel={t('kit.clearSearch')}
        />
      </div>

      <div aria-busy={status === 'loading' || undefined}>{body}</div>
    </div>
  )
}
