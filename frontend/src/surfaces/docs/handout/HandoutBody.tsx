'use client'

import { useTranslations } from 'next-intl'
import { Download } from 'lucide-react'
import { Button, Textarea } from '@/components/desk'
import { AutoGrowTextarea } from '../parts/AutoGrowTextarea'
import { DocLines } from '../parts/DocLines'
import type { ResourceContentShape, ResourceShape } from '../parts/doc-helpers'

const RESOURCE_KINDS = new Set(['WORKSHEET', 'EXERCISES', 'READING', 'STUDY_GUIDE'])

export function HandoutDetailsExtra({
  kind,
  onExport,
  exportRunning,
}: {
  kind?: string | undefined
  onExport: (format: 'pdf' | 'docx') => void
  exportRunning: boolean
}) {
  const t = useTranslations('app.docs.handout')
  const kindKey = kind && RESOURCE_KINDS.has(kind) ? (kind as 'WORKSHEET') : null

  return (
    <>
      {kindKey ? (
        <dl className="yd-doc-meta">
          <div className="yd-doc-meta-row">
            <dt>{t('typeLabel')}</dt>
            <dd>{t(`kinds.${kindKey}`)}</dd>
          </div>
        </dl>
      ) : null}

      <div className="yd-doc-details-block">
        <p className="yd-doc-details-head">{t('exportTitle')}</p>
        <p className="yd-doc-details-sub">{t('exportBody')}</p>
        <div className="yd-export-pair">
          <Button
            tone="quiet"
            size="sm"
            loading={exportRunning}
            disabled={exportRunning}
            icon={<Download size={15} strokeWidth={1.75} aria-hidden="true" />}
            onClick={() => onExport('pdf')}
          >
            PDF
          </Button>
          <Button
            tone="quiet"
            size="sm"
            loading={exportRunning}
            disabled={exportRunning}
            icon={<Download size={15} strokeWidth={1.75} aria-hidden="true" />}
            onClick={() => onExport('docx')}
          >
            Word
          </Button>
        </div>
      </div>
    </>
  )
}

export interface HandoutBodyProps {
  draft: ResourceShape
  onBodyChange: (value: string) => void
  onBodyBlur: () => void
  onAnswerKeyChange: (value: string) => void
  onAnswerKeyBlur: () => void
  onTagsCommit: (tags: string[]) => void
}

export function HandoutBody({
  draft,
  onBodyChange,
  onBodyBlur,
  onAnswerKeyChange,
  onAnswerKeyBlur,
  onTagsCommit,
}: HandoutBodyProps) {
  const t = useTranslations('app.docs.handout')
  const tLines = useTranslations('app.docs.lines')
  const tDetails = useTranslations('app.docs.details')
  const tDocs = useTranslations('app.docs')

  const content: ResourceContentShape = draft.content ?? { kind: 'WORKSHEET', body: '' }
  const kindKey =
    content.kind && RESOURCE_KINDS.has(content.kind) ? (content.kind as 'WORKSHEET') : null
  const metaParts = [
    kindKey ? t(`kinds.${kindKey}`) : null,
    draft.gradeLevel?.trim() ? tDetails('gradeOption', { grade: draft.gradeLevel.trim() }) : null,
    draft.subject?.trim() || null,
  ].filter(Boolean)

  return (
    <>
      <section className="yd-doc-sec" aria-label={t('body')}>
        {metaParts.length > 0 ? <p className="yd-handout-meta">{metaParts.join(' · ')}</p> : null}
        <h2 className="yd-handout-title">{draft.title?.trim() || tDocs('untitled')}</h2>
        <AutoGrowTextarea
          value={content.body ?? ''}
          placeholder={t('bodyPlaceholder')}
          aria-label={t('body')}
          onChange={onBodyChange}
          onBlur={onBodyBlur}
        />
      </section>

      <section className="yd-doc-sec" aria-labelledby="rs-key">
        <div className="yd-doc-sec-head">
          <h2 id="rs-key" className="yd-doc-sec-title">
            {t('answerKey')}
          </h2>
        </div>
        <Textarea
          value={content.answerKey ?? ''}
          placeholder={t('answerKeyPlaceholder')}
          aria-labelledby="rs-key"
          rows={5}
          onChange={(event) => onAnswerKeyChange(event.target.value)}
          onBlur={onAnswerKeyBlur}
        />
      </section>

      <section className="yd-doc-sec" aria-labelledby="rs-tags">
        <div className="yd-doc-sec-head">
          <h2 id="rs-tags" className="yd-doc-sec-title">
            {tLines('tags')}
          </h2>
        </div>
        <DocLines
          label={tLines('tags')}
          value={draft.tags ?? []}
          placeholder={tLines('tagPlaceholder')}
          emptyLabel={tLines('noTags')}
          onCommit={onTagsCommit}
        />
      </section>
    </>
  )
}
