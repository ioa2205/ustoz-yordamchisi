'use client'

import { useTranslations } from 'next-intl'
import { ChevronRight, Mic } from 'lucide-react'
import { LoadingRows } from '@/components/desk'

export interface LessonRow {
  id: string
  title: string
  time: string
  classroomName: string | null
  lessonPlanId: string | null
  classroomId: string | null
}

/** Without `?lesson`: today's lessons, or record without a plan. */
export function LessonPick({
  lessons,
  loading,
  onPick,
}: {
  lessons: readonly LessonRow[]
  loading: boolean
  onPick: (row: LessonRow | null) => void
}) {
  const t = useTranslations('app.live')
  return (
    <section className="yd-live-card yd-live-pick" aria-labelledby="yd-live-pick">
      <h2 id="yd-live-pick" className="yd-live-card-title">
        {t('pick.title')}
      </h2>
      <p className="yd-live-card-sub">{t('pick.sub')}</p>

      {loading ? (
        <LoadingRows rows={3} label={t('focus.loading')} />
      ) : lessons.length === 0 ? (
        <p className="yd-live-empty">{t('pick.empty')}</p>
      ) : (
        <ul className="yd-live-lessons" aria-label={t('pick.label')}>
          {lessons.map((row) => (
            <li key={row.id}>
              <button type="button" className="yd-live-lesson" onClick={() => onPick(row)}>
                <span className="yd-live-lesson-time">{row.time}</span>
                <span className="yd-live-lesson-text">
                  <span className="yd-live-lesson-title">{row.title}</span>
                  {row.classroomName ? (
                    <span className="yd-live-lesson-class">{row.classroomName}</span>
                  ) : null}
                </span>
                <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <button type="button" className="yd-live-lesson yd-live-none" onClick={() => onPick(null)}>
        <span className="yd-live-lesson-time" aria-hidden="true">
          <Mic size={16} strokeWidth={1.75} />
        </span>
        <span className="yd-live-lesson-text">
          <span className="yd-live-lesson-title">{t('pick.none')}</span>
          <span className="yd-live-lesson-class">{t('pick.noneBody')}</span>
        </span>
        <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </section>
  )
}
