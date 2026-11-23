'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { CircleCheck, Download, Info, Loader2, Lock, LogOut, Mic, ShieldCheck, TriangleAlert } from 'lucide-react'
import { Button, PageHead, Pill, Segmented, useConfirm } from '@/components/ua'
import { useScribe } from '@/features/scribe/ScribeProvider'
import { useScribeStore } from '@/features/scribe/scribe-store'
import { TranscriptView } from '@/features/scribe/TranscriptView'
import { ConnectionBadge, LevelMeter, RecordingControls, SessionTimer, SummaryContent } from '@/features/scribe/widget-parts'
import { LessonPlanPanel } from './LessonPlanPanel'
import { AskPanel } from './AskPanel'
import { useLessonPlan, planToContext, planTitle } from './useLessonPlan'
import { routes } from '@/lib/routes'

type Pane = 'plan' | 'transcript' | 'ask'

/**
 * ClassScribe during a lesson (concept 26): the recorder on its dark card,
 * the live notes under it, and beside them the lesson plan and a place to ask
 * about the lesson. It reads its lifecycle from the shared scribe store and
 * controller; the floating widget contributes only the consent dialog here.
 */
export function LiveClassMode({ lessonParam }: { lessonParam: string | null }) {
  const t = useTranslations('scribe')
  const router = useRouter()
  const confirm = useConfirm()
  const controller = useScribe()
  const phase = useScribeStore((s) => s.phase)
  const connection = useScribeStore((s) => s.connection)
  const micError = useScribeStore((s) => s.micError)
  const summaries = useScribeStore((s) => s.summaries)
  const audioUrl = useScribeStore((s) => s.audioUrl)
  const storeLessonId = useScribeStore((s) => s.linkedLessonPlanId)
  const requestStart = useScribeStore((s) => s.requestStart)
  const [pane, setPane] = useState<Pane>('transcript')

  const lessonPlanId = storeLessonId ?? lessonParam
  const planQuery = useLessonPlan(lessonPlanId)
  const recording = phase === 'recording' || phase === 'paused'

  // Guard closing the tab while recording.
  useEffect(() => {
    if (!recording) return
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [recording])

  async function onExit() {
    if (recording) {
      const ok = await confirm({
        title: t('liveClass.exitTitle'),
        body: t('liveClass.exitBody'),
        confirmLabel: t('liveClass.exitConfirm'),
        cancelLabel: t('liveClass.exitCancel'),
        closeLabel: t('complete.close'),
        tone: 'danger',
      })
      if (!ok) return
    }
    router.push(routes.today())
  }

  const title = planTitle(planQuery.data)
  const plan = (
    <section className="ua-card ua-in" data-pane="plan" style={{ ['--i' as string]: 1 }} aria-labelledby="live-plan">
      <div className="ua-card-head">
        <h2 id="live-plan" className="ua-card-title">
          {t('liveClass.lessonPlanTitle')}
        </h2>
      </div>
      <LessonPlanPanel
        plan={planQuery.data}
        isLoading={planQuery.isLoading}
        hasLessonPlan={Boolean(lessonPlanId)}
        emptyLabel={t('liveClass.noLessonPlan')}
        emptyDescription={t('liveClass.noLessonPlanBody')}
      />
    </section>
  )

  return (
    <div className="ua-page">
      <PageHead
        title={t('liveClass.title')}
        sub={title ?? t('liveClass.subtitle')}
        actions={
          <>
            <Pill tone="ok" icon={<Lock size={14} aria-hidden="true" />}>
              {t('liveClass.privateChip')}
            </Pill>
            {recording ? <ConnectionBadge connection={connection} /> : null}
            <Button icon={<LogOut size={17} aria-hidden="true" />} onClick={() => void onExit()}>
              {t('liveClass.exit')}
            </Button>
          </>
        }
      />

      <div className="ua-live-tabs ua-in">
        <Segmented
          label={t('liveClass.tabsLabel')}
          value={pane}
          onChange={setPane}
          fill
          options={[
            { value: 'plan', label: t('liveClass.tabPlan') },
            { value: 'transcript', label: t('liveClass.tabTranscript') },
            { value: 'ask', label: t('liveClass.tabAsk') },
          ]}
        />
      </div>

      <div className="ua-live" data-pane={pane}>
        <div className="ua-stack" data-pane="transcript">
          <Recorder
            phase={phase}
            level={controller.level}
            micError={micError}
            onStart={() => requestStart({ linkedLessonPlanId: lessonPlanId ?? null })}
            onRetryMic={() => void controller.retryMic()}
            controls={
              <RecordingControls
                phase={phase}
                onBookmark={() => controller.addBookmark()}
                onTogglePause={controller.togglePause}
                onEnd={() => void controller.endSession()}
              />
            }
          />

          {recording ? (
            <section className="ua-card ua-in" style={{ ['--i' as string]: 1 }} aria-labelledby="live-notes">
              <div className="ua-card-head">
                <h2 id="live-notes" className="ua-card-title">
                  {t('liveClass.transcriptTitle')}
                </h2>
              </div>
              <TranscriptView onBookmarkAt={(at) => controller.addBookmark(at)} className="ua-transcript-live" />
            </section>
          ) : null}

          {phase === 'complete' ? (
            <>
              {summaries?.teacher ? <SummaryCard label={t('complete.teacher')} content={summaries.teacher.content} /> : null}
              {summaries?.student ? <SummaryCard label={t('complete.student')} content={summaries.student.content} /> : null}
              {audioUrl ? (
                <div>
                  <a className="ua-btn" href={audioUrl} target="_blank" rel="noreferrer" download>
                    <Download size={17} aria-hidden="true" />
                    {t('complete.download')}
                  </a>
                </div>
              ) : null}
            </>
          ) : null}
        </div>

        <div className="ua-stack ua-live-side">
          {plan}
          <div data-pane="ask">
            <AskPanel lessonContext={planToContext(planQuery.data)} />
          </div>
        </div>
      </div>
    </div>
  )
}

/** The dark recorder card: start, then status, timer, level and controls. */
function Recorder({
  phase,
  level,
  micError,
  onStart,
  onRetryMic,
  controls,
}: {
  phase: ReturnType<typeof useScribeStore.getState>['phase']
  level: number
  micError: string | null
  onStart: () => void
  onRetryMic: () => void
  controls: ReactNode
}) {
  const t = useTranslations('scribe')

  if (phase === 'recording' || phase === 'paused') {
    return (
      <section className="ua-dark ua-recorder ua-in" aria-label={t('liveClass.title')}>
        <p className="ua-recorder-status" data-paused={phase === 'paused' ? '' : undefined}>
          <span className="ua-rec-dot" data-paused={phase === 'paused' ? '' : undefined} aria-hidden="true" />
          {phase === 'paused' ? t('recording.paused') : t('recording.title')}
        </p>
        <SessionTimer className="ua-recorder-timer" />
        <LevelMeter level={level} />
        {controls}
        <p className="ua-recorder-note">
          <Info size={16} aria-hidden="true" />
          {t('liveClass.audioNote')}
        </p>
      </section>
    )
  }

  if (phase === 'processing') {
    return (
      <section className="ua-dark ua-recorder ua-in" role="status" aria-live="polite">
        <Loader2 size={30} className="ua-spin ua-recorder-icon" aria-hidden="true" />
        <h2>{t('processing.title')}</h2>
        <p>{t('processing.body')}</p>
      </section>
    )
  }

  if (phase === 'complete') {
    return (
      <section className="ua-dark ua-recorder ua-in">
        <CircleCheck size={30} className="ua-recorder-icon ua-ok-ink" aria-hidden="true" />
        <h2>{t('complete.title')}</h2>
        <p>{t('complete.subtitle')}</p>
      </section>
    )
  }

  if (phase === 'error') {
    return (
      <section className="ua-dark ua-recorder ua-in" role="alert">
        <TriangleAlert size={30} className="ua-recorder-icon" aria-hidden="true" />
        <h2>{t('micError.title')}</h2>
        {micError ? <p>{micError}</p> : null}
        <div className="ua-rec-controls">
          <Button tone="primary" onClick={onRetryMic}>
            {t('micError.retry')}
          </Button>
          <a className="ua-btn" href={t('micError.docsUrl')} target="_blank" rel="noreferrer">
            {t('micError.help')}
          </a>
        </div>
      </section>
    )
  }

  // Idle / consent: the same card, with one big start button.
  return (
    <section className="ua-dark ua-recorder ua-recorder-idle ua-in" aria-labelledby="live-ready">
      <button type="button" className="ua-rec-start" onClick={onStart} aria-label={t('liveClass.startCta')}>
        <Mic size={40} aria-hidden="true" />
      </button>
      <p className="ua-rec-start-label">{t('liveClass.startCta')}</p>
      <h2 id="live-ready">{t('liveClass.readyTitle')}</h2>
      <p>{t('liveClass.readyBody')}</p>
      <p className="ua-recorder-note">
        <ShieldCheck size={16} aria-hidden="true" />
        {t('liveClass.consentHint')}
      </p>
    </section>
  )
}

/** One summary, on a plain sheet. Used live and on the recap. */
export function SummaryCard({ label, content }: { label: string; content: unknown }) {
  return (
    <section className="ua-card ua-in">
      <div className="ua-card-head">
        <h2 className="ua-card-title">{label}</h2>
      </div>
      <SummaryContent content={content} />
    </section>
  )
}
