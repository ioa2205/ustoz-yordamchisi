'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { AlertTriangle, Download, Loader2, LogOut, Mic, ShieldCheck, Sparkles } from 'lucide-react'
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Eyebrow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  cn,
} from '@app/ui'
import { Stagger, StaggerItem } from '@/lib/motion'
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
import { LessonPlanPanel } from './LessonPlanPanel'
import { AskPanel } from './AskPanel'
import { useLessonPlan, planToContext } from './useLessonPlan'

/**
 * The focused "live mode" — the full-screen recording surface (plan / live
 * transcript / AI assistant) the teacher works in during a class. Reads its
 * lifecycle from the shared scribe store + controller, so the route page and the
 * dev preview drive it identically. The floating ClassScribeWidget contributes
 * only the (global) consent modal here; all in-session UI lives inline below.
 */
export function LiveClassMode({ lessonParam }: { lessonParam: string | null }) {
  const t = useTranslations('scribe')
  const router = useRouter()
  const controller = useScribe()
  const phase = useScribeStore((s) => s.phase)
  const connection = useScribeStore((s) => s.connection)
  const micError = useScribeStore((s) => s.micError)
  const summaries = useScribeStore((s) => s.summaries)
  const audioUrl = useScribeStore((s) => s.audioUrl)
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
      emptyDescription={t('liveClass.noLessonPlanBody')}
    />
  )
  const centerPanel = (
    <CenterPanel
      phase={phase}
      micError={micError}
      level={controller.level}
      summaries={summaries}
      audioUrl={audioUrl}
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
      {/* Glass chrome header — recording status, timer, connection, exit. */}
      <header className="glass-chrome z-10 flex items-center justify-between gap-3 border-b border-border px-4 py-2.5 sm:px-page-x">
        <div className="flex min-w-0 items-center gap-2.5">
          <RecordingDot recording={phase === 'recording'} paused={phase === 'paused'} />
          <h1 className="truncate font-display text-lg font-medium tracking-[-0.01em]">
            {t('liveClass.title')}
          </h1>
          {recording ? (
            <span className="hidden items-center gap-2 rounded-full border border-border bg-card/70 px-2.5 py-1 text-xs sm:inline-flex">
              <span className="font-medium text-foreground/85">
                {phase === 'paused' ? t('recording.paused') : t('recording.title')}
              </span>
              <span aria-hidden className="text-border-strong">·</span>
              <SessionTimer className="text-muted-foreground" />
            </span>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {/* The single connection indicator — always visible while recording,
              across every breakpoint and (on mobile) every tab. */}
          {recording ? <ConnectionBadge connection={connection} /> : null}
          <Button variant="outline" size="sm" onClick={onExit}>
            <LogOut className="size-4" />
            <span className="hidden sm:inline">{t('liveClass.exit')}</span>
          </Button>
        </div>
      </header>

      {/* Desktop: three columns */}
      <div className="hidden min-h-0 flex-1 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="min-h-0 overflow-y-auto border-r border-border p-4">{planPanel}</section>
        <section className="min-h-0 overflow-y-auto p-4">{centerPanel}</section>
        <section className="min-h-0 overflow-y-auto border-l border-border p-4">{askPanel}</section>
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
          <TabsContent value="transcript" className="min-h-0 flex-1 overflow-y-auto p-3">{centerPanel}</TabsContent>
          <TabsContent value="ask" className="min-h-0 flex-1 overflow-y-auto p-3">{askPanel}</TabsContent>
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

/** Pulsing red dot while recording, amber while paused, calm grey when idle. */
function RecordingDot({ recording, paused }: { recording: boolean; paused: boolean }) {
  return (
    <span className="relative flex size-3 shrink-0 items-center justify-center" aria-hidden>
      {recording ? (
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-destructive/60 motion-reduce:hidden" />
      ) : null}
      <span
        className={cn(
          'relative size-2.5 rounded-full',
          recording ? 'bg-destructive' : paused ? 'bg-warning' : 'bg-muted-foreground',
        )}
      />
    </span>
  )
}

function CenterPanel({
  phase,
  micError,
  level,
  summaries,
  audioUrl,
  t,
  onStart,
  onBookmark,
  onTogglePause,
  onEnd,
  onRetryMic,
}: {
  phase: ReturnType<typeof useScribeStore.getState>['phase']
  micError: string | null
  level: number
  summaries: ReturnType<typeof useScribeStore.getState>['summaries']
  audioUrl: string | null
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
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="text-sm font-semibold">{t('liveClass.transcriptTitle')}</h2>
            {/* Timer in-panel on mobile, where the header hides the recording chip. */}
            <SessionTimer className="text-xs text-muted-foreground sm:hidden" />
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <Mic className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <LevelMeter level={level} className="flex-1" />
        </div>
        <div className="min-h-0 flex-1">
          <TranscriptView onBookmarkAt={(at) => onBookmark(at)} className="h-full" />
        </div>
        {/* Thumb-zone control bar: buttons stretch full-width on mobile. */}
        <div className="shrink-0 pt-0.5">
          <RecordingControls
            phase={phase}
            onBookmark={() => onBookmark()}
            onTogglePause={onTogglePause}
            onEnd={onEnd}
          />
        </div>
      </div>
    )
  }
  if (phase === 'processing') {
    return (
      <div
        className="flex h-full flex-col items-center justify-center gap-4 px-4 text-center"
        role="status"
        aria-live="polite"
      >
        <div className="ai-shimmer flex size-16 items-center justify-center rounded-2xl border border-ai/25">
          <Loader2 className="size-7 animate-spin text-ai-strong motion-reduce:animate-none" />
        </div>
        <div className="space-y-1.5">
          <AiEyebrow label={t('liveClass.aiSummaryEyebrow')} className="justify-center" />
          <p className="font-display text-xl font-medium tracking-[-0.01em]">{t('processing.title')}</p>
          <p className="mx-auto max-w-sm text-sm leading-relaxed text-muted-foreground">{t('processing.body')}</p>
        </div>
      </div>
    )
  }
  if (phase === 'complete') {
    return (
      <Stagger className="space-y-5">
        <StaggerItem className="space-y-1.5">
          <div className="flex items-center justify-between gap-3">
            <AiEyebrow label={t('liveClass.aiSummaryEyebrow')} />
            <Badge variant="ai">{t('complete.aiBadge')}</Badge>
          </div>
          <h2 className="font-display text-2xl font-medium tracking-[-0.01em]">{t('complete.title')}</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">{t('complete.subtitle')}</p>
        </StaggerItem>
        {summaries?.teacher ? (
          <StaggerItem>
            <AiSummaryCard label={t('complete.teacher')} content={summaries.teacher.content} />
          </StaggerItem>
        ) : null}
        {summaries?.student ? (
          <StaggerItem>
            <AiSummaryCard label={t('complete.student')} content={summaries.student.content} />
          </StaggerItem>
        ) : null}
        {audioUrl ? (
          <StaggerItem>
            <Button asChild variant="outline" size="sm">
              <a href={audioUrl} target="_blank" rel="noreferrer" download>
                <Download className="size-4" />
                {t('complete.download')}
              </a>
            </Button>
          </StaggerItem>
        ) : null}
      </Stagger>
    )
  }
  if (phase === 'error') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 px-4 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
          <AlertTriangle className="size-6" />
        </span>
        <div className="space-y-1.5">
          <p className="font-display text-xl font-medium tracking-[-0.01em]">{t('micError.title')}</p>
          <p className="mx-auto max-w-sm text-sm leading-relaxed text-muted-foreground">{micError}</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button size="sm" onClick={onRetryMic}>{t('micError.retry')}</Button>
          <Button asChild size="sm" variant="outline">
            <a href={t('micError.docsUrl')} target="_blank" rel="noreferrer">{t('micError.help')}</a>
          </Button>
        </div>
      </div>
    )
  }
  // idle / consent — the calm "ready" state with a large record control.
  return (
    <Stagger className="flex h-full flex-col items-center justify-center gap-6 px-4 text-center">
      <StaggerItem>
        <Eyebrow>{t('eyebrow')}</Eyebrow>
      </StaggerItem>
      <StaggerItem className="flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={onStart}
          aria-label={t('liveClass.startCta')}
          className="group relative flex size-28 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[var(--shadow-panel)] outline-none transition-transform duration-200 ease-emphasized hover:scale-[1.03] active:scale-95 focus-visible:ring-4 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none motion-reduce:hover:scale-100"
        >
          <span aria-hidden className="absolute inset-0 rounded-full ring-1 ring-inset ring-white/25" />
          <Mic className="size-11" />
        </button>
        <p className="text-sm font-semibold">{t('liveClass.startCta')}</p>
      </StaggerItem>
      <StaggerItem className="space-y-2">
        <h2 className="font-display text-2xl font-medium tracking-[-0.01em]">{t('liveClass.readyTitle')}</h2>
        <p className="mx-auto max-w-sm text-sm leading-relaxed text-muted-foreground">{t('liveClass.readyBody')}</p>
      </StaggerItem>
      <StaggerItem>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="size-3.5 shrink-0" />
          {t('liveClass.consentHint')}
        </p>
      </StaggerItem>
    </Stagger>
  )
}

/** Coral AI eyebrow — Sparkles + mono label, the "this is AI" marker (§2.3). */
export function AiEyebrow({ label, className }: { label: string; className?: string }) {
  return (
    <div className={cn('flex items-center gap-2 text-ai-strong', className)}>
      <Sparkles className="size-4" />
      <span className="font-mono text-[0.65rem] font-semibold uppercase tracking-[0.22em]">{label}</span>
    </div>
  )
}

/** A summary section with a coral-tinted header — reused by live + recap. */
export function AiSummaryCard({ label, content }: { label: string; content: unknown }) {
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card">
      <header className="flex items-center gap-2 border-b border-border bg-ai-soft/60 px-4 py-2.5 dark:bg-ai-soft/40">
        <Sparkles className="size-4 text-ai-strong" aria-hidden />
        <h3 className="font-mono text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-ai-strong">
          {label}
        </h3>
      </header>
      <div className="p-4">
        <SummaryContent content={content} />
      </div>
    </section>
  )
}
