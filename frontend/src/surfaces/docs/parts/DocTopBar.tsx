'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ArrowLeft, PanelRight } from 'lucide-react'
import { Button, Chip, KindTag, SaveState, Tooltip, type SaveStatus } from '@/components/desk'
import { routes, type DocKind } from '@/lib/routes'

export function DocTopBar({
  kind,
  title,
  onTitleChange,
  onTitleCommit,
  saveState,
  draftBadge,
  actions,
  onOpenDetails,
}: {
  kind: DocKind
  title: string
  onTitleChange: (value: string) => void
  onTitleCommit: () => void
  saveState: SaveStatus
  draftBadge?: boolean | undefined
  actions?: ReactNode | undefined
  onOpenDetails: () => void
}) {
  const t = useTranslations('app.docs')
  const tKit = useTranslations('app.kit')

  return (
    <div className="yd-doc-top">
      <div className="yd-doc-top-inner">
        <div className="yd-doc-top-left">
          <Tooltip content={t('backToLibrary')} side="bottom">
            <Link
              href={routes.library({ type: kind })}
              className="yd-icon-btn"
              aria-label={t('backToLibrary')}
            >
              <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </Tooltip>
          <h1 className="yd-sr">{title.trim() || t('untitled')}</h1>
          <input
            className="yd-doc-title"
            value={title}
            placeholder={t('untitled')}
            aria-label={t('titleLabel')}
            maxLength={200}
            onChange={(event) => onTitleChange(event.target.value)}
            onBlur={onTitleCommit}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur()
            }}
          />
          <div className="yd-doc-badges">
            <KindTag kind={kind} label={tKit(`kinds.${kind}`)} />
            {draftBadge ? (
              <Chip tone="amber" dot>
                {t('draft')}
              </Chip>
            ) : null}
            <SaveState
              status={saveState}
              labels={{
                saving: tKit('saveState.saving'),
                saved: tKit('saveState.saved'),
                failed: tKit('saveState.failed'),
              }}
            />
          </div>
        </div>

        <div className="yd-doc-actions">
          {actions}
          <Button
            tone="quiet"
            size="sm"
            className="yd-doc-details-btn"
            icon={<PanelRight size={15} strokeWidth={1.75} aria-hidden="true" />}
            onClick={onOpenDetails}
          >
            {t('detailsButton')}
          </Button>
        </div>
      </div>
    </div>
  )
}
