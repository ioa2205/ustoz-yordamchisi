'use client'

import Link from 'next/link'
import { FileText } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import type { WidgetStatus } from '@/components/dashboard/model'
import { LinkButton } from '@/components/desk/Button'
import { Card, CardHead } from '@/components/desk/Card'
import { DocCover } from '@/components/desk/DocCover'
import { Skeleton } from '@/components/desk/Loading'
import { Empty, Problem } from '@/components/desk/States'
import { formatDayMonth } from '@/lib/dates'
import { routes } from '@/lib/routes'
import type { TodayDraft } from '../today-model'

export interface RecentDraftsProps {
  status: WidgetStatus
  items: TodayDraft[]
  onToggleFavorite: (item: TodayDraft) => void
  onRetry: () => void
}

export function RecentDrafts({ status, items, onToggleFavorite, onRetry }: RecentDraftsProps) {
  const t = useTranslations('app')
  const locale = useLocale()

  return (
    <Card as="section">
      <CardHead
        title={t('today.drafts.title')}
        actions={
          <Link href={routes.library()} prefetch={false} className="yd-today-card-link">
            {t('today.drafts.allLibrary')}
          </Link>
        }
      />

      {status === 'loading' ? (
        <div className="yd-today-drafts-list" role="status" aria-label={t('states.loading')}>
          {[0, 1, 2].map((idx) => (
            <Skeleton key={idx} width="100%" height={116} radius={16} />
          ))}
        </div>
      ) : status === 'error' ? (
        <Problem
          title={t('today.drafts.errorTitle')}
          retryLabel={t('common.retry')}
          onRetry={onRetry}
        />
      ) : items.length === 0 ? (
        <Empty
          icon={<FileText size={22} strokeWidth={1.75} aria-hidden="true" />}
          title={t('today.drafts.emptyTitle')}
          body={t('today.drafts.emptyBody')}
          action={
            <LinkButton href={routes.create()} tone="quiet" size="sm">
              {t('today.drafts.create')}
            </LinkButton>
          }
        />
      ) : (
        <div className="yd-today-drafts-list">
          {items.slice(0, 3).map((item) => {
            const updated = item.updatedAt ? formatDayMonth(new Date(item.updatedAt), locale) : undefined
            return (
              <DocCover
                key={item.id}
                kind={item.kind}
                kindLabel={t(`kit.kinds.${item.kind}`)}
                title={item.title}
                href={item.href}
                meta={item.meta}
                updatedAt={updated}
                favorite={item.isFavorite}
                favoriteLabel={item.isFavorite ? t('kit.favoriteRemove') : t('kit.favoriteAdd')}
                onToggleFavorite={() => onToggleFavorite(item)}
                className="yd-today-draft-cover"
              />
            )
          })}
        </div>
      )}
    </Card>
  )
}
