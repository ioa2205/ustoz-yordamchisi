'use client'

import { useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  AppButton,
  Badge,
  EmptyState,
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  Switch,
  Tabs,
  TabsList,
  TabsTrigger,
  Label,
} from '@app/ui'
import {
  useLibrary,
  useFavoriteToggle,
  type LibraryItemType,
  type UseLibraryParams,
} from './hooks'
import { ContentFilters, type ContentFiltersValue } from '@/features/_shared/ContentFilters'
import { ContentCard } from '@/features/_shared/ContentCard'
import { getFromCacheList } from '@/features/_shared/format'

interface LibraryRow {
  id: string
  type: LibraryItemType
  title?: string | null
  subject?: string | null
  gradeLevel?: string | null
  tags?: string[]
  updatedAt?: string | null
  isFavorite?: boolean
}

const TABS: Array<{ key: 'all' | LibraryItemType; labelKey: string }> = [
  { key: 'all', labelKey: 'tabAll' },
  { key: 'LESSON_PLAN', labelKey: 'tabLessons' },
  { key: 'RESOURCE', labelKey: 'tabResources' },
  { key: 'PRESENTATION', labelKey: 'tabPresentations' },
  { key: 'QUIZ', labelKey: 'tabQuizzes' },
]

function detailHref(item: LibraryRow): string {
  switch (item.type) {
    case 'LESSON_PLAN':
      return `/lessons/${item.id}`
    case 'RESOURCE':
      return `/resources/${item.id}`
    case 'PRESENTATION':
      return `/presentations/${item.id}`
    case 'QUIZ':
      return `/quizzes/${item.id}`
    default:
      return '#'
  }
}

export function LibraryListView() {
  const t = useTranslations('content.library')
  const tc = useTranslations('content.common')
  const [filters, setFilters] = useState<ContentFiltersValue>({
    q: '',
    subject: '',
    gradeLevel: '',
  })
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('all')
  const [favoritesOnly, setFavoritesOnly] = useState(false)

  const params: UseLibraryParams = useMemo(
    () => ({
      q: filters.q || undefined,
      subject: filters.subject || undefined,
      gradeLevel: filters.gradeLevel || undefined,
      type: tab === 'all' ? undefined : (tab as LibraryItemType),
      favoritesOnly: favoritesOnly || undefined,
    }),
    [filters, tab, favoritesOnly],
  )

  const query = useLibrary(params)
  const favorite = useFavoriteToggle()

  const items = useMemo(
    () => getFromCacheList<LibraryRow>(query.data?.pages),
    [query.data],
  )

  return (
    <PageContainer>
      <PageHeader title={t('title')} description={t('description')} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList>
            {TABS.map((tabDef) => (
              <TabsTrigger key={tabDef.key} value={tabDef.key}>
                {t(tabDef.labelKey)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div className="flex items-center gap-2">
          <Switch
            id="favorites-only"
            checked={favoritesOnly}
            onCheckedChange={setFavoritesOnly}
          />
          <Label htmlFor="favorites-only" className="text-sm">
            {t('favoritesOnly')}
          </Label>
        </div>
      </div>

      <ContentFilters value={filters} onChange={setFilters} />

      {query.isLoading ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState title={tc('saveFailed')} onRetry={() => query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          title={tc('noResultsTitle')}
          description={tc('noResultsBody')}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <ContentCard
              key={`${item.type}:${item.id}`}
              href={detailHref(item)}
              title={item.title ?? tc('untitled')}
              subtitle={[item.subject, item.gradeLevel].filter(Boolean).join(' · ')}
              tags={item.tags}
              updatedAt={item.updatedAt}
              badge={t(`type${item.type}` as 'typeLESSON_PLAN')}
              isFavorite={item.isFavorite}
              onFavoriteToggle={() =>
                favorite.mutate({
                  type: item.type,
                  itemId: item.id,
                  current: Boolean(item.isFavorite),
                })
              }
            />
          ))}
        </div>
      )}

      {query.hasNextPage ? (
        <div className="flex justify-center pt-2">
          <AppButton
            variant="outline"
            onClick={() => query.fetchNextPage()}
            disabled={query.isFetchingNextPage}
          >
            {query.isFetchingNextPage ? tc('loading') : tc('loadMore')}
          </AppButton>
        </div>
      ) : null}

      <div className="text-xs text-muted-foreground">
        <Badge variant="outline" className="mr-2">
          {items.length}
        </Badge>
        {tc('items')}
      </div>
    </PageContainer>
  )
}
