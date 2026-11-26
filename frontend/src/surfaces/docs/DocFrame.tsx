'use client'

import '@/styles/desk-docs.css'

import { useState, useSyncExternalStore, type ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { LinkButton, PageSkeleton, Problem, Sheet, type SaveStatus } from '@/components/desk'
import { routes, type DocKind } from '@/lib/routes'
import { DocDetails, type DocDetailsProps } from './parts/DocDetails'
import { DocSheet } from './parts/DocSheet'
import { DocTopBar } from './parts/DocTopBar'
import { languageCodeOf } from './parts/doc-helpers'

const TABLET_UP = '(min-width: 760px)'

function subscribeTablet(onChange: () => void) {
  const media = window.matchMedia(TABLET_UP)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

function useTabletUp(): boolean {
  return useSyncExternalStore(
    subscribeTablet,
    () => window.matchMedia(TABLET_UP).matches,
    () => false,
  )
}

export interface DocFrameProps {
  kind: DocKind
  title: string
  onTitleChange: (value: string) => void
  onTitleCommit: () => void
  saveState: SaveStatus
  draftBadge?: boolean | undefined
  actions?: ReactNode | undefined
  details: DocDetailsProps
  loading?: boolean | undefined
  error?: boolean | undefined
  onRetry?: (() => void) | undefined
  children?: ReactNode | undefined
}

/**
 * Shared frame for the four document editors (§5.8):
 * sticky in-page top bar, max-760px paper sheet, and a 320px right details
 * panel from 1180px up (collapsing to a Details Sheet below 1180px).
 */
export function DocFrame({
  kind,
  title,
  onTitleChange,
  onTitleCommit,
  saveState,
  draftBadge,
  actions,
  details,
  loading = false,
  error = false,
  onRetry,
  children,
}: DocFrameProps) {
  const t = useTranslations('app.docs')
  const tCommon = useTranslations('app.common')
  const tKit = useTranslations('app.kit')
  const [detailsOpen, setDetailsOpen] = useState(false)
  const tabletUp = useTabletUp()
  const lang = languageCodeOf(details.language)

  if (loading) {
    return (
      <div className="yd-page-state">
        <h1 className="yd-sr">{tKit(`kinds.${kind}`)}</h1>
        <PageSkeleton label={tCommon('loading')} />
      </div>
    )
  }

  if (error) {
    return (
      <div className="yd-page-state">
        <Problem
          title={t('loadFailed')}
          titleAs="h1"
          body={t('loadFailedBody')}
          retryLabel={onRetry ? tCommon('retry') : undefined}
          onRetry={onRetry}
        />
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}>
          <LinkButton tone="quiet" href={routes.library({ type: kind })}>
            {t('backToShelf')}
          </LinkButton>
        </div>
      </div>
    )
  }

  const wrappedDetails: DocDetailsProps = details.onRefine
    ? {
        ...details,
        onRefine: () => {
          setDetailsOpen(false)
          details.onRefine?.()
        },
      }
    : details

  return (
    <div className="yd-doc-shell">
      <DocTopBar
        kind={kind}
        title={title}
        onTitleChange={onTitleChange}
        onTitleCommit={onTitleCommit}
        saveState={saveState}
        draftBadge={draftBadge}
        actions={actions}
        onOpenDetails={() => setDetailsOpen(true)}
      />

      <div className="yd-doc-stage">
        <DocSheet label={title.trim() || t('untitled')} {...(lang ? { lang } : {})}>
          {children}
        </DocSheet>

        <aside className="yd-doc-details-aside" aria-label={t('detailsTitle')}>
          <DocDetails {...wrappedDetails} />
        </aside>
      </div>

      <Sheet
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        side={tabletUp ? 'right' : 'bottom'}
        title={t('detailsTitle')}
        closeLabel={tKit('close')}
      >
        <DocDetails {...wrappedDetails} hideHeading />
      </Sheet>
    </div>
  )
}
