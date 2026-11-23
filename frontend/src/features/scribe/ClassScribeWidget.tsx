'use client'

import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { AlertTriangle, CircleCheck, Download, Loader2, X } from 'lucide-react'
import { Button, UaDialog, cx } from '@/components/ua'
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
import { routes } from '@/lib/routes'

// A card floating in the bottom corner, above the phone's tab bar; raised by
// its shadow alone, like the rest of the shell.
const FLOATING = 'ua-layer ua-float'

/**
 * Floating ClassScribe widget, mounted once globally. Renders by phase:
 * consent modal → recording card → processing → complete recap (idle renders
 * nothing but the consent dialog, which the live-class start button opens).
 * On the LiveClassMode page the inline controls take over, so the floating
 * card hides there (consent / processing / complete stay global).
 */
export function ClassScribeWidget() {
  const t = useTranslations('scribe')
  const router = useRouter()
  const pathname = usePathname()
  const onLiveClass = Boolean(pathname?.startsWith(routes.live()))

  const controller = useScribe()
  const phase = useScribeStore((s) => s.phase)
  const connection = useScribeStore((s) => s.connection)
  const sessionId = useScribeStore((s) => s.sessionId)
  const micErrorMsg = useScribeStore((s) => s.micError)
  const errorMsg = useScribeStore((s) => s.error)
  const summaries = useScribeStore((s) => s.summaries)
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
    <UaDialog
      open={phase === 'consent'}
      onOpenChange={(open) => !open && cancelStart()}
      size="lg"
      title={t('consent.title')}
      description={`${t('consent.versionLabel')}: ${t('consent.version')}`}
      closeLabel={t('complete.close')}
      footer={
        <>
          <Button onClick={cancelStart} disabled={controller.isBusy}>
            {t('consent.cancel')}
          </Button>
          <Button
            tone="primary"
            busy={controller.isBusy}
            onClick={() => void controller.confirmConsent()}
            disabled={!agreed || controller.isBusy}
          >
            {t('consent.agree')}
          </Button>
        </>
      }
    >
      <div className="ua-consent-text">
        <Markdown source={t('consent.markdown')} />
      </div>
      <label className="ua-consent-agree">
        <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} />
        <span>{t('consent.agreeCheckbox')}</span>
      </label>
    </UaDialog>
  )

  // On LiveClassMode the page renders all in-session UI inline; the widget only
  // contributes the (global) consent modal there.
  if (onLiveClass) return consentModal

  // ── Processing / complete (global recap) ──────────────────────────────────
  if (phase === 'processing') {
    return (
      <>
        {consentModal}
        <div className={FLOATING} role="status" aria-live="polite">
          <p className="ua-float-title">
            <Loader2 size={17} className="ua-spin" aria-hidden="true" />
            {t('processing.title')}
          </p>
          <p className="ua-hint">{t('processing.body')}</p>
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
        <div className={cx(FLOATING, 'ua-float-wide')}>
          <div className="ua-float-head">
            <p className="ua-float-title">
              <CircleCheck size={18} className="ua-ok-ink" aria-hidden="true" />
              {t('complete.title')}
            </p>
            <Button tone="ghost" size="sm" iconOnly aria-label={t('complete.close')} onClick={() => reset()}>
              <X size={18} aria-hidden="true" />
            </Button>
          </div>
          <div className="ua-float-scroll">
            {teacher ? (
              <section className="ua-summary-box">
                <h3 className="ua-subhead">{t('complete.teacher')}</h3>
                <SummaryContent content={teacher.content} />
              </section>
            ) : null}
            {student ? (
              <section className="ua-summary-box">
                <h3 className="ua-subhead">{t('complete.student')}</h3>
                <SummaryContent content={student.content} />
              </section>
            ) : null}
          </div>
          <div className="ua-float-actions">
            {audioUrl ? (
              <a className="ua-btn" data-size="sm" href={audioUrl} target="_blank" rel="noreferrer" download>
                <Download size={16} aria-hidden="true" />
                {t('complete.download')}
              </a>
            ) : null}
            {sessionId && !onLiveClass ? (
              <Button size="sm" tone="primary" onClick={() => router.push(routes.recap(sessionId))}>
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
          <p className="ua-float-title ua-danger-ink">
            <AlertTriangle size={17} aria-hidden="true" />
            {t('micError.title')}
          </p>
          <p className="ua-hint">{micErrorMsg ?? errorMsg}</p>
          <div className="ua-float-actions">
            <Button size="sm" tone="primary" onClick={() => void controller.retryMic()}>
              {t('micError.retry')}
            </Button>
            <a className="ua-btn" data-size="sm" href={t('micError.docsUrl')} target="_blank" rel="noreferrer">
              {t('micError.help')}
            </a>
            <Button size="sm" tone="ghost" onClick={() => reset()}>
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
          <div className="ua-float-head">
            <p className="ua-float-title">
              <span className="ua-rec-dot" data-paused={phase === 'paused' ? '' : undefined} aria-hidden="true" />
              <span>{phase === 'paused' ? t('recording.paused') : t('recording.title')}</span>
              <SessionTimer className="ua-muted" />
            </p>
            <ConnectionBadge connection={connection} />
          </div>
          <LevelMeter level={controller.level} className="ua-level-sm" />
          <div className="ua-float-transcript">
            <TranscriptView onBookmarkAt={(at) => controller.addBookmark(at)} />
          </div>
          <RecordingControls
            phase={phase}
            size="sm"
            onBookmark={() => controller.addBookmark()}
            onTogglePause={controller.togglePause}
            onEnd={() => void controller.endSession()}
          />
        </div>
      </>
    )
  }

  // ── Idle ────────────────────────────────────────────────────────────────────
  // No floating button while idle: it sat over page content on every screen.
  // Sessions start on the ClassScribe page (the rail, Today and the command
  // palette all lead there); its start button opens the consent dialog, which
  // stays mounted here.
  return consentModal
}
