'use client'

import { useTranslations } from 'next-intl'
import { ChevronDown, ClipboardCheck, FileText, Presentation, Sparkles } from 'lucide-react'
import {
  Button,
  Chip,
  LinkButton,
  Menu,
  MenuLink,
  Note,
  Progress,
  Spark,
} from '@/components/desk'
import { routes } from '@/lib/routes'

export type DraftingPhase = 'idle' | 'drafting' | 'done' | 'failed'

export function DraftingCard({
  phase,
  topic,
  meta,
  progress,
  jobStatus,
  generatedId,
  generatedTitle,
  matchingQuery,
  onRetry,
  onEdit,
  onReset,
}: {
  phase: Exclude<DraftingPhase, 'idle'>
  topic: string
  meta: string
  progress?: number | undefined
  jobStatus?: 'queued' | 'active' | undefined
  generatedId?: string | null | undefined
  generatedTitle?: string | null | undefined
  matchingQuery: {
    topic?: string | undefined
    classroomId?: string | undefined
    subject?: string | undefined
    grade?: string | undefined
  }
  onRetry: () => void
  onEdit: () => void
  onReset: () => void
}) {
  const t = useTranslations('app.create')

  if (phase === 'failed') {
    return (
      <aside className="yd-card yd-create-card" aria-live="polite">
        <Note tone="assistant" title={t('drafting.failedTitle')}>
          {t('drafting.failedBody')}
        </Note>
        <div className="yd-create-draft-actions">
          <Button tone="assist" onClick={onRetry}>
            {t('actions.retry')}
          </Button>
          <Button tone="quiet" onClick={onEdit}>
            {t('actions.editRequest')}
          </Button>
        </div>
      </aside>
    )
  }

  if (phase === 'done' && generatedId) {
    const title = generatedTitle || topic
    const fromParams = { from: generatedId, ...matchingQuery }

    return (
      <aside className="yd-card yd-create-card" aria-live="polite">
        <div className="yd-create-card-top">
          <Chip tone="green">{t('drafting.doneTitle')}</Chip>
        </div>
        <div>
          <h2 className="yd-create-draft-title">{title}</h2>
          <p className="yd-create-draft-sub">{meta}</p>
        </div>
        <p className="yd-create-draft-sub">{t('drafting.doneBody')}</p>
        <div className="yd-create-draft-actions">
          <LinkButton tone="primary" href={routes.doc('lesson', generatedId)}>
            {t('actions.openDoc')}
          </LinkButton>
          <Menu
            trigger={
              <Button
                tone="quiet"
                icon={<Sparkles size={15} strokeWidth={1.75} aria-hidden="true" />}
                trailingIcon={<ChevronDown size={14} strokeWidth={1.75} aria-hidden="true" />}
              >
                {t('actions.makeMatching')}
              </Button>
            }
          >
            <MenuLink
              href={routes.create({ kind: 'slides', ...fromParams })}
              icon={<Presentation size={16} strokeWidth={1.75} aria-hidden="true" />}
            >
              {t('actions.makeSlides')}
            </MenuLink>
            <MenuLink
              href={routes.create({ kind: 'quiz', ...fromParams })}
              icon={<ClipboardCheck size={16} strokeWidth={1.75} aria-hidden="true" />}
            >
              {t('actions.makeQuiz')}
            </MenuLink>
            <MenuLink
              href={routes.create({ kind: 'handout', ...fromParams })}
              icon={<FileText size={16} strokeWidth={1.75} aria-hidden="true" />}
            >
              {t('actions.makeHandout')}
            </MenuLink>
          </Menu>
          <Button tone="ghost" onClick={onReset}>
            {t('actions.createAnother')}
          </Button>
        </div>
      </aside>
    )
  }

  const pct = typeof progress === 'number' && progress > 0 ? progress : undefined
  const statusLine = jobStatus === 'active' ? t('drafting.active') : t('drafting.queued')

  return (
    <aside className="yd-card yd-create-card" aria-live="polite">
      <div className="yd-create-draft-head">
        <Spark size="md" />
        <h2 className="yd-create-draft-title">{t('drafting.title')}</h2>
      </div>
      <div>
        <p className="yd-create-draft-sub">{topic}</p>
        <p className="yd-create-preview-meta">{meta}</p>
      </div>
      <Progress
        tone="assistant"
        indeterminate={pct === undefined}
        value={pct}
        label={t('drafting.progressLabel')}
      />
      <p className="yd-create-preview-meta">
        {statusLine} · {t('drafting.sub')}
      </p>
    </aside>
  )
}
