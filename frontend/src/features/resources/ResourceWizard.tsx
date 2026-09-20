'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { BookOpenText, ClipboardList, FileText, NotebookPen, type LucideIcon } from 'lucide-react'
import { ContentWizard, type ContentWizardInitial } from '@/features/_shared/ContentWizard'
import { useGenerateResource } from './hooks'

const KINDS: Array<{ value: 'WORKSHEET' | 'EXERCISES' | 'READING' | 'STUDY_GUIDE'; Icon: LucideIcon }> = [
  { value: 'WORKSHEET', Icon: FileText },
  { value: 'EXERCISES', Icon: ClipboardList },
  { value: 'READING', Icon: BookOpenText },
  { value: 'STUDY_GUIDE', Icon: NotebookPen },
]

/** A new material (concept 27, left side): its kind as four tiles, then the topic. */
export function ResourceWizard({ initial }: { initial?: ContentWizardInitial | undefined } = {}) {
  const t = useTranslations('content.resources')
  const generate = useGenerateResource()
  const [kind, setKind] = useState<(typeof KINDS)[number]['value']>('WORKSHEET')

  return (
    <ContentWizard
      ns="resources"
      base="/resources"
      initial={initial}
      generate={generate}
      toBody={(v) => ({
        title: v.title.trim() || v.topic.trim(),
        subject: v.subject.trim(),
        gradeLevel: v.gradeLevel.trim() || undefined,
        language: v.language,
        kind,
        topic: v.topic.trim(),
        extraContext: v.extra.trim() || undefined,
      })}
      top={
        <fieldset className="ua-kinds">
          <legend className="ua-label">{t('kindLabel')}</legend>
          <div className="ua-kinds-grid">
            {KINDS.map(({ value, Icon }) => (
              <label key={value} className="ua-kind">
                <input
                  type="radio"
                  name="resource-kind"
                  value={value}
                  className="sr-only"
                  checked={kind === value}
                  onChange={() => setKind(value)}
                />
                <span className="ua-plate" data-kind="resource" aria-hidden="true">
                  <Icon size={20} />
                </span>
                <span>
                  <b>{t(`kind${value}`)}</b>
                  <small>{t(`kind${value}Desc`)}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      }
    />
  )
}
