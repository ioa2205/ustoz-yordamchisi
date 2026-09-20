'use client'

import { useTranslations } from 'next-intl'
import { ContentWizard, type ContentWizardInitial } from '@/features/_shared/ContentWizard'
import { useGeneratePresentation } from './hooks'

const SLIDE_COUNTS = [5, 6, 8, 10, 12, 15]

/** A new presentation (concept 28, as a form): the topic and how many slides. */
export function PresentationWizard({ initial }: { initial?: ContentWizardInitial | undefined } = {}) {
  const t = useTranslations('content.presentations')
  const generate = useGeneratePresentation()
  return (
    <ContentWizard
      ns="presentations"
      base="/presentations"
      initial={initial}
      generate={generate}
      count={{ label: t('slideCount'), options: SLIDE_COUNTS, value: 8 }}
      toBody={(v) => ({
        title: v.title.trim() || v.topic.trim(),
        subject: v.subject.trim(),
        gradeLevel: v.gradeLevel.trim() || undefined,
        language: v.language,
        slideCount: v.count,
        topic: v.topic.trim(),
        extraContext: v.extra.trim() || undefined,
      })}
    />
  )
}
