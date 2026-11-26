'use client'

import type { ReactNode } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Button, Field, Select } from '@/components/desk'
import { formatDate } from '@/lib/dates'
import { languageCodeOf } from './doc-helpers'

export interface DocClassroomOption {
  id: string
  name: string
}

export interface DocDetailsProps {
  subject?: string | null | undefined
  gradeLevel?: string | null | undefined
  durationMinutes?: number | null | undefined
  language?: string | null | undefined
  createdAt?: string | null | undefined
  updatedAt?: string | null | undefined
  /** Lesson only: active classrooms + handler to change `classroomId`. */
  classrooms?: DocClassroomOption[] | undefined
  classroomId?: string | null | undefined
  onClassroomChange?: ((classroomId: string | null) => void) | undefined
  /** Lesson only: opens the universal assistant drawer. */
  onRefine?: (() => void) | undefined
  /** Kind-specific details cards (e.g. slide themes, quiz checks, handout export). */
  extra?: ReactNode | undefined
  /** Hide the panel heading when rendered inside the Sheet (which has its own title). */
  hideHeading?: boolean | undefined
}

const LANG_LABEL_KEY = {
  en: 'langEn',
  ru: 'langRu',
  uz: 'langUz',
} as const

function formatMetaDate(
  iso: string | null | undefined,
  locale: string,
): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return formatDate(date, locale, { dateStyle: 'medium', timeZone: 'Asia/Tashkent' })
}

export function DocDetails({
  subject,
  gradeLevel,
  durationMinutes,
  language,
  createdAt,
  updatedAt,
  classrooms,
  classroomId,
  onClassroomChange,
  onRefine,
  extra,
  hideHeading = false,
}: DocDetailsProps) {
  const t = useTranslations('app.docs.details')
  const tRoot = useTranslations('app.docs')
  const locale = useLocale()

  const langCode = languageCodeOf(language)
  const createdText = formatMetaDate(createdAt, locale)
  const updatedText = formatMetaDate(updatedAt, locale)

  return (
    <div className="yd-doc-details">
      {!hideHeading ? <h2 className="yd-doc-details-head">{tRoot('detailsTitle')}</h2> : null}

      {onClassroomChange ? (
        <Field label={t('class')}>
          <Select
            value={classroomId ?? ''}
            onChange={(event) => onClassroomChange(event.target.value || null)}
          >
            <option value="">{t('classNone')}</option>
            {(classrooms ?? []).map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.name}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}

      <dl className="yd-doc-meta">
        <div className="yd-doc-meta-row">
          <dt>{t('subject')}</dt>
          <dd>{subject?.trim() || t('empty')}</dd>
        </div>
        <div className="yd-doc-meta-row">
          <dt>{t('grade')}</dt>
          <dd>{gradeLevel?.trim() ? t('gradeOption', { grade: gradeLevel.trim() }) : t('empty')}</dd>
        </div>
        {durationMinutes !== undefined ? (
          <div className="yd-doc-meta-row">
            <dt>{t('duration')}</dt>
            <dd>
              {typeof durationMinutes === 'number' && durationMinutes > 0
                ? t('durationValue', { count: durationMinutes })
                : t('empty')}
            </dd>
          </div>
        ) : null}
        <div className="yd-doc-meta-row">
          <dt>{t('language')}</dt>
          <dd>{langCode ? t(LANG_LABEL_KEY[langCode]) : t('empty')}</dd>
        </div>
        <div className="yd-doc-meta-row">
          <dt>{t('created')}</dt>
          <dd className="yd-num">{createdText ?? t('empty')}</dd>
        </div>
        <div className="yd-doc-meta-row">
          <dt>{t('updated')}</dt>
          <dd className="yd-num">{updatedText ?? t('empty')}</dd>
        </div>
      </dl>

      {onRefine ? (
        <Button tone="assist" block onClick={onRefine}>
          {t('refineWithAssistant')}
        </Button>
      ) : null}

      {extra}
    </div>
  )
}
