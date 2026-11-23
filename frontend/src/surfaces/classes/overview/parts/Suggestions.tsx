'use client'

import Link from 'next/link'
import { CheckCircle2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { Intervention } from '@app/types'
import { Card, CardHead, Empty, LinkButton, LoadingRows, Spark } from '@/components/desk'
import { routes } from '@/lib/routes'

export interface SuggestionsProps {
  classroomId: string
  loading: boolean
  items: Intervention[]
}

export function Suggestions({ classroomId, loading, items }: SuggestionsProps) {
  const t = useTranslations('app')

  return (
    <Card as="section" aria-labelledby="cls-ov-suggestions">
      <CardHead
        titleId="cls-ov-suggestions"
        title={t('classes.overview.suggestionsTitle')}
        sub={t('classes.overview.suggestionsSub')}
        actions={
          <LinkButton href={routes.classSupport(classroomId)} tone="text" size="sm">
            {t('classes.overview.suggestionsViewAll')}
          </LinkButton>
        }
      />

      {loading ? (
        <LoadingRows rows={2} label={t('common.loading')} />
      ) : items.length === 0 ? (
        <Empty
          tone="ok"
          icon={<CheckCircle2 size={22} strokeWidth={1.75} />}
          title={t('classes.overview.suggestionsEmptyTitle')}
          body={t('classes.overview.suggestionsEmptyBody')}
        />
      ) : (
        <ul className="yd-overview-list">
          {items.slice(0, 4).map((item) => (
            <li key={item.id}>
              <Link
                href={routes.classSupport(classroomId, { plan: item.id })}
                className="yd-overview-suggest-row"
              >
                <div className="yd-overview-suggest-lead">
                  <Spark size="sm" />
                  <div className="yd-overview-row-main">
                    {item.studentName ? (
                      <span className="yd-overview-suggest-student">{item.studentName}</span>
                    ) : null}
                    <span className="yd-overview-suggest-title">{item.title}</span>
                  </div>
                </div>
                <span className="yd-overview-suggest-tag">
                  {t('classes.overview.suggestionsNoticed')}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
