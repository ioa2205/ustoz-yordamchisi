'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import type { Classroom } from '@app/types'
import { Card, Chip, Sparkline } from '@/components/desk'
import { routes } from '@/lib/routes'
import { classSubtitle } from '../classes-model'

export interface ClassCoverData {
  classroom: Classroom
  studentCount: number
  nextLessonLabel: string | null
  attendanceToday: { present: number; total: number } | null
  sparkline: number[]
  suggestedCount: number
  isArchived: boolean
}

export function ClassCover({ item }: { item: ClassCoverData }) {
  const t = useTranslations('app')
  const {
    classroom,
    studentCount,
    nextLessonLabel,
    attendanceToday,
    sparkline,
    suggestedCount,
    isArchived,
  } = item

  const subject = classSubtitle(classroom)
  const subParts = [
    subject,
    t('classes.index.studentsCount', { count: studentCount }),
  ].filter(Boolean)

  return (
    <Card as="article" interactive className="yd-class-cover">
      <Link href={routes.class(classroom.id)} className="yd-class-cover-link">
        <div className="yd-class-cover-top">
          <div className="yd-class-cover-heading">
            <h2 className="yd-class-cover-name">{classroom.name}</h2>
            <p className="yd-class-cover-sub">{subParts.join(' · ')}</p>
          </div>

          {isArchived ? (
            <Chip tone="neutral">{t('classes.index.archivedBadge')}</Chip>
          ) : suggestedCount > 0 ? (
            <Chip tone="amber" dot>
              {t('classes.index.suggestionsCount', { count: suggestedCount })}
            </Chip>
          ) : null}
        </div>

        <div className="yd-class-cover-bottom">
          <div className="yd-class-cover-meta">
            <span>
              {nextLessonLabel
                ? t('classes.index.nextLesson', { when: nextLessonLabel })
                : (
                  <span className="yd-class-cover-muted">
                    {t('classes.index.nextLessonNone')}
                  </span>
                )}
            </span>
            <span>
              {attendanceToday ? (
                t('classes.index.attendanceToday', {
                  present: attendanceToday.present,
                  total: attendanceToday.total,
                })
              ) : (
                <span className="yd-class-cover-muted">
                  {t('classes.index.attendanceNone')}
                </span>
              )}
            </span>
          </div>

          {sparkline.length >= 2 ? (
            <span className="yd-class-cover-spark">
              <Sparkline
                values={sparkline}
                width={96}
                height={26}
                label={t('classes.index.sparklineLabel')}
              />
            </span>
          ) : null}
        </div>
      </Link>
    </Card>
  )
}
