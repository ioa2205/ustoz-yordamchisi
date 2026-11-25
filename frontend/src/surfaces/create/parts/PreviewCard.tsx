'use client'

import { useTranslations } from 'next-intl'
import { Chip, KindTag, Spark } from '@/components/desk'
import type { DocKind } from '@/lib/routes'
import { CAN_DRAFT } from '../capabilities'
import type { CreateForm } from '../create-request'

function PreviewMiniature({ kind }: { kind: DocKind }) {
  if (kind === 'lesson') {
    return (
      <div className="yd-create-mini" aria-hidden="true">
        <span className="yd-create-mini-bar" data-accent="ink" style={{ width: '54%' }} />
        <span className="yd-create-mini-bar" style={{ width: '88%' }} />
        <span className="yd-create-mini-bar" style={{ width: '70%' }} />
      </div>
    )
  }

  if (kind === 'slides') {
    return (
      <div className="yd-create-mini" aria-hidden="true">
        <svg viewBox="0 0 120 34" width="100%" height="34" fill="none">
          <path
            d="M4 28 C 24 28, 34 8, 56 14 C 76 20, 92 6, 116 8"
            stroke="var(--yd-sky-mid)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle cx="56" cy="14" r="3" fill="var(--yd-sky-mid)" />
        </svg>
      </div>
    )
  }

  if (kind === 'quiz') {
    return (
      <div className="yd-create-mini" aria-hidden="true">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: 'var(--yd-green)',
              flex: 'none',
            }}
          />
          <span className="yd-create-mini-bar" data-accent="green" style={{ width: '64%' }} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: 'var(--yd-fill-2)',
              flex: 'none',
            }}
          />
          <span className="yd-create-mini-bar" style={{ width: '78%' }} />
        </div>
      </div>
    )
  }

  return (
    <div className="yd-create-mini" aria-hidden="true">
      <span className="yd-create-mini-bar" data-accent="red" style={{ width: '48%' }} />
      <span className="yd-create-mini-bar" style={{ width: '92%' }} />
      <span className="yd-create-mini-bar" style={{ width: '66%' }} />
    </div>
  )
}

export function PreviewCard({
  form,
  classroomName,
}: {
  form: CreateForm
  classroomName?: string | undefined
}) {
  const t = useTranslations('app.create')
  const tk = useTranslations('app.kit.kinds')
  const canDraft = CAN_DRAFT[form.kind]
  const kindLabel = tk(form.kind)
  const outline = t.raw(`preview.outline.${form.kind}`) as string[]
  const topicText = form.topic.trim()

  const metaParts: string[] = [
    classroomName || t('preview.noClass'),
    form.subject.trim(),
    form.grade.trim() ? t('fields.gradeOption', { grade: form.grade.trim() }) : '',
    form.kind === 'lesson' ? t('fields.durationValue', { count: form.durationMinutes }) : '',
    form.kind === 'handout' ? t(`fields.handoutKinds.${form.handoutKind}`) : '',
    t(`fields.languages.${form.language}`),
  ].filter(Boolean)

  return (
    <aside className="yd-card yd-create-card" aria-label={t('preview.label')}>
      <div className="yd-create-card-top">
        <span className="yd-create-eyebrow">{t('preview.label')}</span>
        {canDraft ? (
          <Chip tone="amber" icon={<Spark size="sm" />}>
            {t('preview.draftTag')}
          </Chip>
        ) : (
          <Chip tone="neutral">{t('preview.blankTag')}</Chip>
        )}
      </div>

      <div className="yd-create-sheet">
        <div className="yd-create-sheet-head">
          <KindTag kind={form.kind} label={kindLabel} />
        </div>

        <PreviewMiniature kind={form.kind} />

        <div>
          <h2
            className="yd-create-preview-title"
            data-placeholder={topicText ? undefined : 'true'}
          >
            {topicText || t('preview.untitled', { kind: kindLabel.toLowerCase() })}
          </h2>
          <p className="yd-create-preview-meta">{metaParts.join(' · ')}</p>
        </div>

        <ul className="yd-create-outline">
          {outline.map((item) => (
            <li key={item}>
              <span className="yd-create-outline-dot" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        {canDraft && form.notes.trim() ? (
          <div className="yd-create-notes-box">
            <span className="yd-create-notes-label">{t('preview.notesLabel')}</span>
            <span>{form.notes.trim()}</span>
          </div>
        ) : null}
      </div>
    </aside>
  )
}
