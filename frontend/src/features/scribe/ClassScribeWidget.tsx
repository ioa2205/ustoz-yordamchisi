'use client'

import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { AlertTriangle, Download, Loader2, Mic, X } from 'lucide-react'
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  ScrollArea,
  cn,
} from '@app/ui'
import { Markdown } from './Markdown'
import { TranscriptView } from './TranscriptView'
import {
  ConnectionBadge,
  LevelMeter,
  RecordingControls,
  SessionTimer,
  SummaryContent,
} from './widget-parts'
import { useScribe } from './ScribeProvider'
import { useScribeStore } from './scribe-store'
import { useSessionAudioUrl, useSessionSummaries } from './hooks'

const FLOATING = 'fixed bottom-4 right-4 z-40 w-[22rem] max-w-[calc(100vw-2rem)] rounded-xl border bg-background p-4 shadow-panel'

/**
 * Floating ClassScribe widget, mounted once globally. Renders by phase:
 * idle FAB → consent modal → recording card → processing → complete recap.
 * On the LiveClassMode page the inline controls take over, so the floating
 * card hides there (consent / processing / complete stay global).
 */
export function ClassScribeWidget() {
  const t = useTranslations('scribe')
  const router = useRouter()
  const pathname = usePathname()
  const onLiveClass = Boolean(pathname?.startsWith('/live-class'))

  const controller = useScribe()
  const phase = useScribeStore((s) => s.phase)
  const connection = useScribeStore((s) => s.connection)
  const sessionId = useScribeStore((s) => s.sessionId)
  const micErrorMsg = useScribeStore((s) => s.micError)
  const errorMsg = useScribeStore((s) => s.error)
  const summaries = useScribeStore((s) => s.summaries)
  const requestStart = useScribeStore((s) => s.requestStart)
  const cancelStart = useScribeStore((s) => s.cancelStart)
  const reset = useScribeStore((s) => s.reset)
  const setPhase = useScribeStore((s) => s.setPhase)
  const setSummaries = useScribeStore((s) => s.setSummaries)
  const setAudioUrl = useScribeStore((s) => s.setAudioUrl)

  const [agreed, setAgreed] = useState(false)

  // Poll summaries while processing/complete; flip to complete when ready.
  const summariesQuery = useSessionSummaries(
    sessionId ?? undefined,
    phase === 'processing' || phase === 'complete',
  )
  const audioQuery = useSessionAudioUrl(sessionId ?? undefined, phase === 'complete')

  useEffect(() => {
    if (summariesQuery.data && phase === 'processing') {
      setSummaries(summariesQuery.data)
      setPhase('complete')
    }
  }, [summariesQuery.data, phase, setSummaries, setPhase])

  useEffect(() => {
    if (audioQuery.data?.url) setAudioUrl(audioQuery.data.url)
  }, [audioQuery.data, setAudioUrl])

  useEffect(() => {
    if (phase !== 'consent') setAgreed(false)
  }, [phase])

  // ── Consent modal (global) ───────────────────────────────────────────────
  const consentModal = (
    <Dialog open={phase === 'consent'} onOpenChange={(open) => !open && cancelStart()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('consent.title')}</DialogTitle>
          <DialogDescription>
            {t('consent.versionLabel')}: {t('consent.version')}
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[50vh] pr-4">
          <Markdown source={t('consent.markdown')} />
        </ScrollArea>
        <label className="mt-2 flex items-start gap-2 text-sm">
          <Checkbox checked={agreed} onCheckedChange={(v) => setAgreed(v === true)} className="mt-0.5" />
          <span>{t('consent.agreeCheckbox')}</span>
        </label>
        <DialogFooter>
          <Button variant="ghost" onClick={cancelStart} disabled={controller.isBusy}>
            {t('consent.cancel')}
          </Button>
          <Button onClick={() => void controller.confirmConsent()} disabled={!agreed || controller.isBusy}>
            {controller.isBusy ? <Loader2 className="mr-1 size-4 animate-spin" /> : null}
            {t('consent.agree')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )

  // On LiveClassMode the page renders all in-session UI inline; the widget only
  // contributes the (global) consent modal there.
  if (onLiveClass) return consentModal

  // ── Processing / complete (global recap) ──────────────────────────────────
  if (phase === 'processing') {
    return (
      <>
        {consentModal}
        <div className={FLOATING} role="status">
          <div className="flex items-center gap-2">
            <Loader2 className="size-4 animate-spin text-accent-600" />
            <p className="text-sm font-medium">{t('processing.title')}</p>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{t('processing.body')}</p>
        </div>
      </>
    )
  }

  if (phase === 'complete') {
    const teacher = summaries?.teacher ?? summariesQuery.data?.teacher
    const student = summaries?.student ?? summariesQuery.data?.student
    const audioUrl = audioQuery.data?.url
    return (
      <>
        {consentModal}
        <div className={cn(FLOATING, 'w-[26rem]')}>
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">{t('complete.title')}</p>
            <Button variant="ghost" size="icon" aria-label={t('complete.close')} onClick={() => reset()}>
              <X className="size-4" />
            </Button>
          </div>
          <ScrollArea className="mt-3 max-h-[55vh] pr-3">
            <div className="space-y-4">
              {teacher ? (
                <section>
                  <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-accent-700">
                    {t('complete.teacher')}
                  </h3>
                  <SummaryContent content={teacher.content} />
                </section>
              ) : null}
              {student ? (
                <section>
                  <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-accent-700">
                    {t('complete.student')}
                  </h3>
                  <SummaryContent content={student.content} />
                </section>
              ) : null}
            </div>
          </ScrollArea>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {audioUrl ? (
              <Button asChild variant="outline" size="sm">
                <a href={audioUrl} target="_blank" rel="noreferrer" download>
                  <Download className="mr-1 size-4" />
                  {t('complete.download')}
                </a>
              </Button>
            ) : null}
            {sessionId && !onLiveClass ? (
              <Button
                size="sm"
                onClick={() => router.push(`/live-class?recap=${sessionId}`)}
              >
                {t('complete.openRecap')}
              </Button>
            ) : null}
          </div>
        </div>
      </>
    )
  }

  // ── Mic / start error ──────────────────────────────────────────────────────
  if (phase === 'error') {
    return (
      <>
        {consentModal}
        <div className={FLOATING}>
          <div className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="size-4" />
            <p className="text-sm font-medium">{t('micError.title')}</p>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{micErrorMsg ?? errorMsg}</p>
          <div className="mt-3 flex items-center gap-2">
            <Button size="sm" onClick={() => void controller.retryMic()}>
              {t('micError.retry')}
            </Button>
            <Button asChild variant="outline" size="sm">
              <a href={t('micError.docsUrl')} target="_blank" rel="noreferrer">
                {t('micError.help')}
              </a>
            </Button>
            <Button variant="ghost" size="sm" onClick={() => reset()}>
              {t('consent.cancel')}
            </Button>
          </div>
        </div>
      </>
    )
  }

  // ── Recording / paused ──────────────────────────────────────────────────────
  if (phase === 'recording' || phase === 'paused') {
    return (
      <>
        {consentModal}
        <div className={FLOATING}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className={cn('size-2.5 rounded-full', phase === 'recording' ? 'bg-destructive animate-pulse' : 'bg-warning')} />
              <span className="text-sm font-semibold">
                {phase === 'paused' ? t('recording.paused') : t('recording.title')}
              </span>
              <SessionTimer className="text-xs text-muted-foreground" />
            </div>
            <ConnectionBadge connection={connection} />
          </div>
          <LevelMeter level={controller.level} className="my-3" />
          <div className="h-32">
            <TranscriptView onBookmarkAt={(at) => controller.addBookmark(at)} className="h-full" />
          </div>
          <div className="mt-3">
            <RecordingControls
              phase={phase}
              size="sm"
              onBookmark={() => controller.addBookmark()}
              onTogglePause={controller.togglePause}
              onEnd={() => void controller.endSession()}
            />
          </div>
        </div>
      </>
    )
  }

  // ── Idle FAB ────────────────────────────────────────────────────────────────
  return (
    <>
      {consentModal}
      <Button
        onClick={() => requestStart()}
        className="fixed bottom-4 right-4 z-40 h-12 gap-2 rounded-full shadow-panel"
        aria-label={t('start')}
      >
        <Mic className="size-5" />
        <span className="hidden sm:inline">{t('start')}</span>
      </Button>
    </>
  )
}
