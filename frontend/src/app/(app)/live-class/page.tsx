'use client'

import { Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Download, Loader2, LogOut } from 'lucide-react'
import { Button, Eyebrow, LoadingState } from '@app/ui'
import { Reveal, Stagger, StaggerItem } from '@/lib/motion'
import { LiveClassMode, AiSummaryCard } from '@/features/live-class/LiveClassMode'
import { useSessionAudioUrl, useSessionSummaries } from '@/features/scribe/hooks'

export const dynamic = 'force-dynamic'

export default function LiveClassPage() {
  return (
    <Suspense fallback={<div className="px-page-x py-page-y"><LoadingState /></div>}>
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

function RecapView({ sessionId }: { sessionId: string }) {
  const t = useTranslations('scribe')
  const router = useRouter()
  const summaries = useSessionSummaries(sessionId, true)
  const audio = useSessionAudioUrl(sessionId, true)

  return (
    <div className="mx-auto max-w-3xl px-page-x py-page-y">
      <Reveal>
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0 space-y-3">
            <Eyebrow rule>{t('eyebrow')}</Eyebrow>
            <h1 className="font-display text-3xl font-medium tracking-[-0.015em] sm:text-[2.5rem]">
              {t('liveClass.recapTitle')}
            </h1>
          </div>
          <Button variant="outline" size="sm" onClick={() => router.push('/dashboard')}>
            <LogOut className="size-4" />
            <span className="hidden sm:inline">{t('liveClass.exit')}</span>
          </Button>
        </div>
      </Reveal>

      <div className="mt-6">
        {summaries.isLoading ? (
          <div
            className="flex items-center gap-3 rounded-lg border border-ai/25 bg-ai-soft/50 px-4 py-3 text-sm text-ai-strong dark:bg-ai-soft/30"
            role="status"
            aria-live="polite"
          >
            <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
            {t('processing.title')}
          </div>
        ) : summaries.data ? (
          <Stagger className="space-y-4">
            <StaggerItem>
              <AiSummaryCard label={t('complete.teacher')} content={summaries.data.teacher.content} />
            </StaggerItem>
            <StaggerItem>
              <AiSummaryCard label={t('complete.student')} content={summaries.data.student.content} />
            </StaggerItem>
            {audio.data?.url ? (
              <StaggerItem>
                <Button asChild variant="outline" size="sm">
                  <a href={audio.data.url} target="_blank" rel="noreferrer" download>
                    <Download className="size-4" />
                    {t('complete.download')}
                  </a>
                </Button>
              </StaggerItem>
            ) : null}
          </Stagger>
        ) : (
          <p className="text-sm text-muted-foreground">{t('liveClass.recapPending')}</p>
        )}
      </div>
    </div>
  )
}
