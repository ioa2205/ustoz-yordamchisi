'use client'

import '@/styles/desk-live.css'
import { useTranslations } from 'next-intl'
import { Download, Loader2 } from 'lucide-react'
import { Crumbs, LoadingRows, Note, Problem } from '@/components/desk'
import { routes } from '@/lib/routes'
import { RecapLinks, type RecapLinkTargets } from './parts/RecapLinks'
import { SummaryBlock } from './parts/SummaryBlock'

export type RecapStatus = 'loading' | 'pending' | 'ready' | 'error'

export interface RecapContentProps {
  title: string
  meta: string | null
  status: RecapStatus
  teacher: unknown
  student: unknown
  audioUrl: string | null
  links: RecapLinkTargets
  canAsk: boolean
  onAsk: () => void
  onRetry: () => void
}

/** The recap, from props only: summaries on the left, next steps on the right. */
export function RecapContent({
  title,
  meta,
  status,
  teacher,
  student,
  audioUrl,
  links,
  canAsk,
  onAsk,
  onRetry,
}: RecapContentProps) {
  const t = useTranslations('app.live')
  const tc = useTranslations('app.common')

  return (
    <div className="yd-recap">
      <Crumbs
        label={t('recap.crumbRecap')}
        items={[
          { label: t('recap.crumbToday'), href: routes.today() },
          { label: t('recap.crumbRecap') },
        ]}
      />
      <header className="yd-recap-header">
        <h1 className="yd-recap-title">{title}</h1>
        {meta ? <p className="yd-recap-meta">{meta}</p> : null}
      </header>

      {status === 'error' ? (
        <Problem
          title={t('recap.errorTitle')}
          body={t('recap.errorBody')}
          retryLabel={tc('retry')}
          onRetry={onRetry}
        />
      ) : (
        <div className="yd-recap-grid">
          <div className="yd-recap-main">
            {status === 'loading' ? (
              <LoadingRows rows={4} label={t('recap.loading')} />
            ) : status === 'pending' ? (
              <Note
                icon={<Loader2 size={16} strokeWidth={1.75} className="yd-spin" aria-hidden="true" />}
                title={t('recap.pending')}
              >
                {t('recap.pendingBody')}
              </Note>
            ) : (
              <>
                <SummaryBlock tone="assistant" title={t('recap.teacher')} content={teacher} />
                <SummaryBlock tone="plain" title={t('recap.student')} content={student} />
                {audioUrl ? (
                  <div className="yd-recap-actions">
                    <a className="yd-btn" data-tone="quiet" href={audioUrl} target="_blank" rel="noreferrer" download>
                      <Download size={16} strokeWidth={1.75} aria-hidden="true" />
                      {t('recap.audio')}
                    </a>
                  </div>
                ) : null}
              </>
            )}
          </div>
          <aside className="yd-recap-side">
            <RecapLinks links={links} canAsk={canAsk} onAsk={onAsk} />
          </aside>
        </div>
      )}
    </div>
  )
}
