'use client'

import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { Download, Loader2, LogOut } from 'lucide-react'
import { Button, Note, PageHead } from '@/components/ua'
import { SummaryCard } from '@/features/live-class/LiveClassMode'
import { useSessionAudioUrl, useSessionSummaries } from '@/features/scribe/hooks'
import { routes } from '@/lib/routes'

/** A finished lesson's summaries, opened from the widget or a link. */
export function RecapView({ sessionId }: { sessionId: string }) {
  const t = useTranslations('scribe')
  const router = useRouter()
  const summaries = useSessionSummaries(sessionId, true)
  const audio = useSessionAudioUrl(sessionId, true)

  return (
    <div className="ua-page">
      <PageHead
        eyebrow={t('eyebrow')}
        title={t('liveClass.recapTitle')}
        actions={
          <Button icon={<LogOut size={17} aria-hidden="true" />} onClick={() => router.push(routes.today())}>
            {t('liveClass.exit')}
          </Button>
        }
      />
      <div className="ua-stack ua-recap">
        {summaries.isLoading ? (
          <Note icon={<Loader2 size={18} className="ua-spin" aria-hidden="true" />}>{t('processing.title')}</Note>
        ) : summaries.data ? (
          <>
            <SummaryCard label={t('complete.teacher')} content={summaries.data.teacher.content} />
            <SummaryCard label={t('complete.student')} content={summaries.data.student.content} />
            {audio.data?.url ? (
              <div>
                <a className="ua-btn" href={audio.data.url} target="_blank" rel="noreferrer" download>
                  <Download size={17} aria-hidden="true" />
                  {t('complete.download')}
                </a>
              </div>
            ) : null}
          </>
        ) : (
          <Note>{t('liveClass.recapPending')}</Note>
        )}
      </div>
    </div>
  )
}
