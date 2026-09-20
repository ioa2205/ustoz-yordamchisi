'use client'

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Plate } from '@/components/ua'
import { CONTENT_TYPES, CONTENT_TYPE_ORDER, type ContentType } from './content-types'

const KEYS: Record<ContentType, { title: string; body: string }> = {
  LESSON_PLAN: { title: 'studioLessonTitle', body: 'studioLessonBody' },
  RESOURCE: { title: 'studioResourceTitle', body: 'studioResourceBody' },
  PRESENTATION: { title: 'studioPresentationTitle', body: 'studioPresentationBody' },
  QUIZ: { title: 'studioQuizTitle', body: 'studioQuizBody' },
}

/**
 * "What does your class need?" (concept 19) — the four ways to start, shown
 * where a teacher has made nothing yet. Each card opens that kind's form.
 */
export function ContentStudio() {
  const t = useTranslations('content.library')
  return (
    <section className="ua-card ua-studio ua-in" aria-labelledby="studio-title">
      <h2 id="studio-title">{t('studioTitle')}</h2>
      <p>{t('studioBody')}</p>
      <div className="ua-studio-grid">
        {CONTENT_TYPE_ORDER.map((type) => {
          const meta = CONTENT_TYPES[type]
          const Icon = meta.icon
          return (
            <Link key={type} href={meta.newHref} className="ua-studio-card">
              <Plate kind={meta.kind} size="lg">
                <Icon size={24} />
              </Plate>
              <div>
                <b>{t(KEYS[type].title)}</b>
                <p>{t(KEYS[type].body)}</p>
                <span className="ua-studio-go">
                  {t('studioStart')}
                  <ArrowRight size={16} aria-hidden="true" />
                </span>
              </div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
