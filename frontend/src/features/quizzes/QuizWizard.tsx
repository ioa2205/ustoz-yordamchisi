'use client'

import { useTranslations } from 'next-intl'
import { ContentWizard, type ContentWizardInitial } from '@/features/_shared/ContentWizard'
import { useGenerateQuiz } from './hooks'

const QUESTION_COUNTS = [5, 8, 10, 12, 15, 20]

/** A new test (concept 29, as a form): the topic and how many questions. */
export function QuizWizard({ initial }: { initial?: ContentWizardInitial | undefined } = {}) {
  const t = useTranslations('content.quizzes')
  const generate = useGenerateQuiz()
  return (
    <ContentWizard
      ns="quizzes"
      base="/quizzes"
      initial={initial}
      generate={generate}
      count={{ label: t('questionCount'), options: QUESTION_COUNTS, value: 10 }}
      toBody={(v) => ({
        title: v.title.trim() || v.topic.trim(),
        subject: v.subject.trim(),
        gradeLevel: v.gradeLevel.trim() || undefined,
        language: v.language,
        questionCount: v.count,
        topic: v.topic.trim(),
        extraContext: v.extra.trim() || undefined,
      })}
    />
  )
}
