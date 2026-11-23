'use client'

import Link from 'next/link'
import { FileText } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { Card, CardHead, Chip, Empty, LinkButton, LoadingRows } from '@/components/desk'
import { formatDayMonth } from '@/lib/dates'
import { routes } from '@/lib/routes'

export interface OverviewLessonItem {
  id: string
  title: string
  updatedAt: string | null
  isDraft: boolean
}

export interface OverviewRecapItem {
  id: string
  title: string
  startedAt: string
  durationMin: number | null
}

export interface RecentLessonsProps {
  classroomId: string
  subject?: string | null | undefined
  gradeLevel?: string | null | undefined
  loading: boolean
  lessons: OverviewLessonItem[]
  recaps: OverviewRecapItem[]
}

export function RecentLessons({
  classroomId,
  subject,
  gradeLevel,
  loading,
  lessons,
  recaps,
}: RecentLessonsProps) {
  const t = useTranslations('app')
  const locale = useLocale()

  const prepareHref = routes.create({
    kind: 'lesson',
    classroomId,
    ...(subject ? { subject } : {}),
    ...(gradeLevel ? { grade: gradeLevel } : {}),
  })

  return (
    <Card as="section" aria-labelledby="cls-ov-lessons">
      <CardHead
        titleId="cls-ov-lessons"
        title={t('classes.overview.recentTitle')}
      />

      {loading ? (
        <LoadingRows rows={3} label={t('common.loading')} />
      ) : lessons.length === 0 && recaps.length === 0 ? (
        <Empty
          icon={<FileText size={22} strokeWidth={1.75} />}
          title={t('classes.overview.recentEmptyTitle')}
          body={t('classes.overview.recentEmptyBody')}
          action={
            <LinkButton tone="assist" href={prepareHref}>
              {t('classes.overview.recentPrepareAction')}
            </LinkButton>
          }
        />
      ) : (
        <>
          {lessons.length > 0 ? (
            <ul className="yd-overview-list">
              {lessons.map((lesson) => (
                <li key={lesson.id}>
                  <Link href={routes.doc('lesson', lesson.id)} className="yd-overview-row">
                    <div className="yd-overview-row-main">
                      <span className="yd-overview-row-title">{lesson.title}</span>
                      {lesson.updatedAt ? (
                        <span className="yd-overview-row-meta">
                          {formatDayMonth(new Date(lesson.updatedAt), locale)}
                        </span>
                      ) : null}
                    </div>
                    {lesson.isDraft ? (
                      <Chip tone="amber" dot>
                        {t('classes.overview.recentDraftBadge')}
                      </Chip>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}

          {recaps.length > 0 ? (
            <>
              <h3 className="yd-overview-subhead">{t('classes.overview.recentRecapsTitle')}</h3>
              <ul className="yd-overview-list">
                {recaps.map((recap) => (
                  <li key={recap.id}>
                    <Link href={routes.recap(recap.id)} className="yd-overview-row">
                      <div className="yd-overview-row-main">
                        <span className="yd-overview-row-title">{recap.title}</span>
                        <span className="yd-overview-row-meta">
                          {formatDayMonth(new Date(recap.startedAt), locale)}
                        </span>
                      </div>
                      {recap.durationMin !== null ? (
                        <span className="yd-overview-row-val">
                          {t('classes.overview.recentRecapMinutes', {
                            minutes: recap.durationMin,
                          })}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </>
      )}
    </Card>
  )
}
