'use client'

import { BarChart3 } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { Card, CardHead, Empty, LinkButton, Skeleton, Sparkline } from '@/components/desk'
import { formatDayMonth } from '@/lib/dates'
import { routes } from '@/lib/routes'
import type { TrendPoint } from '../../classes-model'

export interface MarksTrendProps {
  classroomId: string
  loading: boolean
  points: TrendPoint[]
}

export function MarksTrend({ classroomId, loading, points }: MarksTrendProps) {
  const t = useTranslations('app')
  const locale = useLocale()
  const recent = [...points].slice(-4).reverse()

  return (
    <Card as="section" aria-labelledby="cls-ov-trend">
      <CardHead
        titleId="cls-ov-trend"
        title={t('classes.overview.marksTrendTitle')}
        sub={t('classes.overview.marksTrendSub')}
        actions={
          <LinkButton
            href={routes.classJournal(classroomId, { view: 'marks' })}
            tone="text"
            size="sm"
          >
            {t('classes.overview.marksTrendOpenJournal')}
          </LinkButton>
        }
      />

      {loading ? (
        <Skeleton width="100%" height={84} radius={16} />
      ) : points.length === 0 ? (
        <Empty
          icon={<BarChart3 size={22} strokeWidth={1.75} />}
          title={t('classes.overview.marksTrendEmpty')}
          body={t('classes.overview.marksTrendEmptyBody')}
        />
      ) : (
        <div className="yd-overview-next">
          {points.length >= 2 ? (
            <div className="yd-overview-trend-box">
              <Sparkline
                values={points.map((point) => point.avgPct)}
                width={520}
                height={64}
                label={t('classes.overview.marksTrendLabel')}
                className="yd-overview-trend-svg"
              />
            </div>
          ) : null}

          <ul className="yd-overview-list">
            {recent.map((point) => (
              <li key={point.assignmentId} className="yd-overview-row">
                <div className="yd-overview-row-main">
                  <span className="yd-overview-row-title">{point.title}</span>
                  {point.date ? (
                    <span className="yd-overview-row-meta">
                      {formatDayMonth(new Date(point.date), locale)}
                    </span>
                  ) : null}
                </div>
                <span className="yd-overview-row-val">
                  {t('classes.overview.marksTrendAvg', { avg: point.avgPct })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}
