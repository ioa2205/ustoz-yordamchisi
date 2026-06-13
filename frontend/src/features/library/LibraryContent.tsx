'use client'

/**
 * Library — the editorial, filterable gallery (plan.md §2, Phase 5).
 *
 * Pure presentational layer: it receives already-resolved state (loading /
 * error / ready) plus the controlled filter values and their setters, and
 * renders the whole surface. The hook wiring lives in {@link LibraryListView};
 * the dev `/preview-library` route feeds this mock data so every state can be
 * screenshotted without a backend. Cursor pagination is preserved — the parent
 * owns `hasNextPage` / `onLoadMore`; this component never refetches.
 */

import type { ComponentType, ReactNode } from 'react'
import Link from 'next/link'
import {
  BookOpen,
  FileText,
  Heart,
  Library as LibraryIcon,
  ListChecks,
  Presentation,
  SearchX,
  Sparkles,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  AppButton,
  Button,
  EmptyState,
  ErrorState,
  PageContainer,
  PageHeader,
  Skeleton,
  cn,
} from '@app/ui'
import { Reveal } from '@/lib/motion'
import { ContentFilters, type ContentFiltersValue } from '@/features/_shared/ContentFilters'
import { ContentCard, type ContentAccentKey } from '@/features/_shared/ContentCard'

export type LibraryItemType = 'LESSON_PLAN' | 'RESOURCE' | 'PRESENTATION' | 'QUIZ'
export type LibraryTab = 'all' | LibraryItemType
export type LibraryStatus = 'loading' | 'error' | 'ready'

export interface LibraryRow {
  id: string
  type: LibraryItemType
  title?: string | null
  subject?: string | null
  gradeLevel?: string | null
  tags?: string[]
  updatedAt?: string | null
  isFavorite?: boolean
}

export interface LibraryContentProps {
  status: LibraryStatus
  items: LibraryRow[]
  filters: ContentFiltersValue
  onFiltersChange: (next: ContentFiltersValue) => void
  tab: LibraryTab
  onTabChange: (next: LibraryTab) => void
  favoritesOnly: boolean
  onFavoritesOnlyChange: (next: boolean) => void
  hasNextPage?: boolean | undefined
  isFetchingNextPage?: boolean | undefined
  onLoadMore?: (() => void) | undefined
  onFavoriteToggle: (item: LibraryRow) => void
  onRetry?: (() => void) | undefined
}

const TYPE_META: Record<
  LibraryItemType,
  { icon: ComponentType<{ className?: string }>; accent: ContentAccentKey }
> = {
  LESSON_PLAN: { icon: BookOpen, accent: 'indigo' },
  RESOURCE: { icon: FileText, accent: 'teal' },
  PRESENTATION: { icon: Presentation, accent: 'amber' },
  QUIZ: { icon: ListChecks, accent: 'green' },
}

const TABS: Array<{ key: LibraryTab; labelKey: string; icon?: ComponentType<{ className?: string }> }> = [
  { key: 'all', labelKey: 'tabAll', icon: LibraryIcon },
  { key: 'LESSON_PLAN', labelKey: 'tabLessons', icon: BookOpen },
  { key: 'RESOURCE', labelKey: 'tabResources', icon: FileText },
  { key: 'PRESENTATION', labelKey: 'tabPresentations', icon: Presentation },
  { key: 'QUIZ', labelKey: 'tabQuizzes', icon: ListChecks },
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

export function LibraryContent({
  status,
  items,
  filters,
  onFiltersChange,
  tab,
  onTabChange,
  favoritesOnly,
  onFavoritesOnlyChange,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  onFavoriteToggle,
  onRetry,
}: LibraryContentProps) {
  const t = useTranslations('content.library')
  const tc = useTranslations('content.common')

  const filtersActive =
    Boolean(filters.q || filters.subject || filters.gradeLevel) ||
    tab !== 'all' ||
    favoritesOnly

  const clearAll = () => {
    onFiltersChange({ q: '', subject: '', gradeLevel: '' })
    onTabChange('all')
    onFavoritesOnlyChange(false)
  }

  return (
    <PageContainer>
      <Reveal y={8}>
        <PageHeader
          eyebrow={t('eyebrow')}
          title={t('title')}
          description={t('description')}
          actions={
            <AppButton asChild variant="ai">
              <Link href="/lessons/new">
                <Sparkles className="size-4" />
                {t('createWithCopilot')}
              </Link>
            </AppButton>
          }
        />
      </Reveal>

      {/* ---- Filter bar: type pills + favorites toggle, then search/subject/grade ---- */}
      <Reveal y={8} delay={0.04} className="space-y-3">
        <div className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {TABS.map((tabDef) => (
            <FilterPill
              key={tabDef.key}
              active={tab === tabDef.key}
              onClick={() => onTabChange(tabDef.key)}
              icon={tabDef.icon}
            >
              {t(tabDef.labelKey)}
            </FilterPill>
          ))}
          <span className="mx-1 h-5 w-px shrink-0 bg-border" aria-hidden="true" />
          <FilterPill
            active={favoritesOnly}
            tone="favorite"
            onClick={() => onFavoritesOnlyChange(!favoritesOnly)}
            icon={Heart}
          >
            {t('favorites')}
          </FilterPill>
        </div>

        <ContentFilters value={filters} onChange={onFiltersChange} />
      </Reveal>

      {/* ---- Results ---- */}
      {status === 'loading' ? (
        <GallerySkeleton />
      ) : status === 'error' ? (
        <ErrorState
          title={t('errorTitle')}
          description={t('errorBody')}
          onRetry={() => onRetry?.()}
          retryLabel={tc('tryAgain')}
        />
      ) : items.length === 0 ? (
        filtersActive ? (
          <EmptyState
            icon={<SearchX className="size-5" />}
            title={t('noResultsTitle')}
            description={t('noResultsBody')}
            action={
              <Button variant="outline" onClick={clearAll}>
                {t('clearFilters')}
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={<LibraryIcon className="size-5" />}
            title={t('emptyTitle')}
            description={t('emptyBody')}
            action={
              <AppButton asChild variant="ai">
                <Link href="/lessons/new">
                  <Sparkles className="size-4" />
                  {t('createWithCopilot')}
                </Link>
              </AppButton>
            }
          />
        )
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((item) => {
              const meta = TYPE_META[item.type]
              const Icon = meta?.icon
              return (
                <ContentCard
                  key={`${item.type}:${item.id}`}
                  href={detailHref(item)}
                  title={item.title ?? tc('untitled')}
                  subtitle={[item.subject, item.gradeLevel].filter(Boolean).join(' · ')}
                  tags={item.tags}
                  updatedAt={item.updatedAt}
                  badge={t(`type${item.type}` as 'typeLESSON_PLAN')}
                  icon={Icon ? <Icon /> : undefined}
                  accentKey={meta?.accent ?? 'neutral'}
                  isFavorite={item.isFavorite}
                  onFavoriteToggle={() => onFavoriteToggle(item)}
                />
              )
            })}
          </div>

          <div className="flex flex-col items-center gap-3 pt-1">
            {hasNextPage ? (
              <AppButton
                variant="outline"
                onClick={() => onLoadMore?.()}
                disabled={isFetchingNextPage}
              >
                {isFetchingNextPage ? tc('loading') : tc('loadMore')}
              </AppButton>
            ) : null}
            <p className="font-mono text-[0.7rem] uppercase tracking-[0.18em] text-muted-foreground">
              {t('resultCount', { count: items.length })}
              {hasNextPage ? '+' : ''}
            </p>
          </div>
        </>
      )}
    </PageContainer>
  )
}

function FilterPill({
  active,
  onClick,
  children,
  icon: Icon,
  tone = 'default',
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
  icon?: ComponentType<{ className?: string }> | undefined
  tone?: 'default' | 'favorite'
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background',
        active
          ? tone === 'favorite'
            ? 'border-accent-300 bg-accent-50 text-accent-700 dark:border-accent-800 dark:bg-accent-900/30 dark:text-accent-100'
            : 'border-foreground bg-foreground text-background'
          : 'border-border bg-card text-muted-foreground hover:border-border-strong hover:text-foreground',
      )}
    >
      {Icon ? (
        <Icon
          className={cn(
            'size-4',
            tone === 'favorite' && active && 'fill-accent-500 text-accent-500',
          )}
        />
      ) : null}
      {children}
    </button>
  )
}

function GallerySkeleton() {
  return (
    <div
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      role="status"
      aria-busy="true"
    >
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-start gap-3">
            <Skeleton className="size-8 shrink-0 rounded-md" />
            <Skeleton className="h-5 w-3/5" />
          </div>
          <Skeleton className="mt-3 h-3 w-2/5" />
          <div className="mt-6 flex items-center justify-between">
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-3 w-12" />
          </div>
        </div>
      ))}
    </div>
  )
}
