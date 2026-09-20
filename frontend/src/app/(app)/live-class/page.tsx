'use client'

import { Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Download, Loader2, LogOut } from 'lucide-react'
import { Button, LoadingRows, Note, PageHead } from '@/components/ua'
import { LiveClassMode, SummaryCard } from '@/features/live-class/LiveClassMode'
import { useSessionAudioUrl, useSessionSummaries } from '@/features/scribe/hooks'

export const dynamic = 'force-dynamic'

export default function LiveClassPage() {
  return (
    <Suspense
      fallback={
        <div className="ua-page">
          <section className="ua-card">
            <LoadingRows rows={4} label="…" />
          </section>
        </div>
      }
    >
      <LiveClass />
    </Suspense>
  )
}

function LiveClass() {
  const params = useSearchParams()
  const recapId = params.get('recap')
  const lessonParam = params.get('lesson')

  if (recapId) return <RecapView sessionId={recapId} />
  return <LiveClassMode lessonParam={lessonParam} />
}

/** A finished lesson's summaries, opened from the widget or a link. */
function RecapView({ sessionId }: { sessionId: string }) {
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
          <Button icon={<LogOut size={17} aria-hidden="true" />} onClick={() => router.push('/dashboard')}>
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
