'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { AlertTriangle, Loader2, LogOut, Mic } from 'lucide-react'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  LoadingState,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  cn,
} from '@app/ui'
import { useScribe } from '@/features/scribe/ScribeProvider'
import { useScribeStore } from '@/features/scribe/scribe-store'
import { TranscriptView } from '@/features/scribe/TranscriptView'
import {
  ConnectionBadge,
  LevelMeter,
  RecordingControls,
  SessionTimer,
  SummaryContent,
} from '@/features/scribe/widget-parts'
import { useSessionAudioUrl, useSessionSummaries } from '@/features/scribe/hooks'
import { LessonPlanPanel } from '@/features/live-class/LessonPlanPanel'
import { AskPanel } from '@/features/live-class/AskPanel'
import { useLessonPlan, planToContext } from '@/features/live-class/useLessonPlan'

export const dynamic = 'force-dynamic'

export default function LiveClassPage() {
  return (
    <Suspense fallback={<div className="px-page-x py-page-y"><LoadingState /></div>}>
      <LiveClass />
    </Suspense>
  )
}

function LiveClass() {
  const t = useTranslations('scribe')
  const router = useRouter()
  const params = useSearchParams()
  const recapId = params.get('recap')
  const lessonParam = params.get('lesson')

  if (recapId) return <RecapView sessionId={recapId} />
  return <LiveSession lessonParam={lessonParam} t={t} router={router} />
}

function LiveSession({
  lessonParam,
  t,
  router,
}: {
  lessonParam: string | null
  t: ReturnType<typeof useTranslations>
  router: ReturnType<typeof useRouter>
}) {
  const controller = useScribe()
  const phase = useScribeStore((s) => s.phase)
  const connection = useScribeStore((s) => s.connection)
  const micError = useScribeStore((s) => s.micError)
  const summaries = useScribeStore((s) => s.summaries)
  const storeLessonId = useScribeStore((s) => s.linkedLessonPlanId)
  const requestStart = useScribeStore((s) => s.requestStart)

  const lessonPlanId = storeLessonId ?? lessonParam
  const planQuery = useLessonPlan(lessonPlanId)

  const recording = phase === 'recording' || phase === 'paused'
  const [exitOpen, setExitOpen] = useState(false)

  // Guard a browser tab-close while recording.
  useEffect(() => {
    if (!recording) return
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [recording])

  const onExit = () => {
    if (recording) setExitOpen(true)
    else router.push('/dashboard')
  }

  const lessonContext = planToContext(planQuery.data)

  const planPanel = (
    <LessonPlanPanel
      plan={planQuery.data}
      isLoading={planQuery.isLoading}
      hasLessonPlan={Boolean(lessonPlanId)}
      emptyLabel={t('liveClass.noLessonPlan')}
    />
  )
  const centerPanel = (
    <CenterPanel
      phase={phase}
      connection={connection}
      micError={micError}
      level={controller.level}
      summaries={summaries}
      t={t}
      onStart={() => requestStart({ linkedLessonPlanId: lessonPlanId ?? null })}
      onBookmark={controller.addBookmark}
      onTogglePause={controller.togglePause}
      onEnd={() => void controller.endSession()}
      onRetryMic={() => void controller.retryMic()}
    />
  )
  const askPanel = <AskPanel lessonContext={lessonContext} />

  return (
    <div className="flex h-[calc(100vh-7rem)] flex-col">
      <header className="flex items-center justify-between border-b px-page-x py-3">
        <div className="flex items-center gap-2">
          <span className={cn('size-2.5 rounded-full', recording ? 'bg-destructive animate-pulse' : 'bg-muted-foreground')} />
          <h1 className="text-base font-semibold">{t('liveClass.title')}</h1>
          {recording ? <SessionTimer className="text-sm text-muted-foreground" /> : null}
        </div>
        <Button variant="outline" size="sm" onClick={onExit}>
          <LogOut className="mr-1 size-4" />
          {t('liveClass.exit')}
        </Button>
      </header>

      {/* Desktop: three columns */}
      <div className="hidden min-h-0 flex-1 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="min-h-0 overflow-y-auto border-r p-4">{planPanel}</section>
        <section className="min-h-0 overflow-y-auto p-4">{centerPanel}</section>
        <section className="min-h-0 overflow-y-auto border-l p-4">{askPanel}</section>
      </div>

      {/* Mobile: tabs */}
      <div className="min-h-0 flex-1 lg:hidden">
        <Tabs defaultValue="transcript" className="flex h-full flex-col">
          <TabsList className="mx-3 mt-3">
            <TabsTrigger value="plan">{t('liveClass.tabPlan')}</TabsTrigger>
            <TabsTrigger value="transcript">{t('liveClass.tabTranscript')}</TabsTrigger>
            <TabsTrigger value="ask">{t('liveClass.tabAsk')}</TabsTrigger>
          </TabsList>
          <TabsContent value="plan" className="min-h-0 flex-1 overflow-y-auto p-4">{planPanel}</TabsContent>
          <TabsContent value="transcript" className="min-h-0 flex-1 overflow-y-auto p-4">{centerPanel}</TabsContent>
          <TabsContent value="ask" className="min-h-0 flex-1 overflow-y-auto p-4">{askPanel}</TabsContent>
        </Tabs>
      </div>

      <Dialog open={exitOpen} onOpenChange={setExitOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('liveClass.exitTitle')}</DialogTitle>
            <DialogDescription>{t('liveClass.exitBody')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setExitOpen(false)}>
              {t('liveClass.exitCancel')}
            </Button>
            <Button variant="destructive" onClick={() => router.push('/dashboard')}>
              {t('liveClass.exitConfirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function CenterPanel({
  phase,
  connection,
  micError,
  level,
  summaries,
  t,
  onStart,
  onBookmark,
  onTogglePause,
  onEnd,
  onRetryMic,
}: {
  phase: ReturnType<typeof useScribeStore.getState>['phase']
  connection: ReturnType<typeof useScribeStore.getState>['connection']
  micError: string | null
  level: number
  summaries: ReturnType<typeof useScribeStore.getState>['summaries']
  t: ReturnType<typeof useTranslations>
  onStart: () => void
  onBookmark: (atSeconds?: number) => void
  onTogglePause: () => void
  onEnd: () => void
  onRetryMic: () => void
}) {
  if (phase === 'recording' || phase === 'paused') {
    return (
      <div className="flex h-full flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">{t('liveClass.transcriptTitle')}</h2>
          <ConnectionBadge connection={connection} />
        </div>
        <LevelMeter level={level} />
        <div className="min-h-0 flex-1">
          <TranscriptView onBookmarkAt={(at) => onBookmark(at)} className="h-full" />
        </div>
        <RecordingControls phase={phase} onBookmark={() => onBookmark()} onTogglePause={onTogglePause} onEnd={onEnd} />
      </div>
    )
  }
  if (phase === 'processing') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
        <Loader2 className="size-6 animate-spin text-accent-600" />
        <p className="text-sm font-medium">{t('processing.title')}</p>
        <p className="max-w-sm text-xs text-muted-foreground">{t('processing.body')}</p>
      </div>
    )
  }
  if (phase === 'complete') {
    return (
      <div className="space-y-4">
        <h2 className="text-base font-semibold">{t('complete.title')}</h2>
        {summaries?.teacher ? (
          <section>
            <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-accent-700">{t('complete.teacher')}</h3>
            <SummaryContent content={summaries.teacher.content} />
          </section>
        ) : null}
        {summaries?.student ? (
          <section>
            <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-accent-700">{t('complete.student')}</h3>
            <SummaryContent content={summaries.student.content} />
          </section>
        ) : null}
      </div>
    )
  }
  if (phase === 'error') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
        <AlertTriangle className="size-6 text-destructive" />
        <p className="text-sm font-medium">{t('micError.title')}</p>
        <p className="max-w-sm text-xs text-muted-foreground">{micError}</p>
        <div className="flex gap-2">
          <Button size="sm" onClick={onRetryMic}>{t('micError.retry')}</Button>
          <Button asChild size="sm" variant="outline">
            <a href={t('micError.docsUrl')} target="_blank" rel="noreferrer">{t('micError.help')}</a>
          </Button>
        </div>
      </div>
    )
  }
  // idle / consent
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
      <p className="max-w-sm text-sm text-muted-foreground">{t('liveClass.transcriptTitle')}</p>
      <Button size="lg" onClick={onStart} className="gap-2">
        <Mic className="size-5" />
        {t('liveClass.startCta')}
      </Button>
    </div>
  )
}

function RecapView({ sessionId }: { sessionId: string }) {
  const t = useTranslations('scribe')
  const router = useRouter()
  const summaries = useSessionSummaries(sessionId, true)
  const audio = useSessionAudioUrl(sessionId, true)

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-page-x py-page-y">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">{t('liveClass.recapTitle')}</h1>
        <Button variant="outline" size="sm" onClick={() => router.push('/dashboard')}>
          <LogOut className="mr-1 size-4" />
          {t('liveClass.exit')}
        </Button>
      </div>
      {summaries.isLoading ? (
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> {t('processing.title')}
        </div>
      ) : summaries.data ? (
        <div className="space-y-4">
          <section className="rounded-lg border p-4">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-accent-700">{t('complete.teacher')}</h3>
            <SummaryContent content={summaries.data.teacher.content} />
          </section>
          <section className="rounded-lg border p-4">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-accent-700">{t('complete.student')}</h3>
            <SummaryContent content={summaries.data.student.content} />
          </section>
          {audio.data?.url ? (
            <Button asChild variant="outline" size="sm">
              <a href={audio.data.url} target="_blank" rel="noreferrer" download>{t('complete.download')}</a>
            </Button>
          ) : null}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{t('liveClass.recapPending')}</p>
      )}
    </div>
  )
}
