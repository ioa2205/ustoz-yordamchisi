'use client'

import '@/styles/desk-live.css'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { CircleCheck, Loader2, Square, TriangleAlert, X } from 'lucide-react'
import { Button, Dialog, IconButton, LinkButton } from '@/components/desk'
import { Markdown } from '@/features/scribe/Markdown'
import { useSessionSummaries } from '@/features/scribe/hooks'
import { useScribe } from '@/features/scribe/ScribeProvider'
import { useScribeStore } from '@/features/scribe/scribe-store'
import type { ScribeConnection, ScribePhase } from '@/features/scribe/types'
import { isFocusPath, routes } from '@/lib/routes'
import { Elapsed } from '@/surfaces/live/parts/Elapsed'

export interface RecorderDockViewProps {
  phase: ScribePhase
  /** On `/app/live` the page draws everything but the consent dialog. */
  onLiveClass: boolean
  startedAt: number | null
  /** Freezes the timer (previews). */
  now?: number | undefined
  connection: ScribeConnection
  /** The mic or start error, when there is one. */
  errorMessage: string | null
  /** Where "Open recap" goes; `null` until the session exists. */
  recapHref: string | null
  busy: boolean
  agreed: boolean
  onAgreedChange: (agreed: boolean) => void
  onCancelConsent: () => void
  onConfirmConsent: () => void
  onStop: () => void
  onRetry: () => void
  onReset: () => void
}

/** The desk recorder dock, from props only: consent, recording pill, processing, complete, error. */
export function RecorderDockView({
  phase,
  onLiveClass,
  startedAt,
  now,
  connection,
  errorMessage,
  recapHref,
  busy,
  agreed,
  onAgreedChange,
  onCancelConsent,
  onConfirmConsent,
  onStop,
  onRetry,
  onReset,
}: RecorderDockViewProps) {
  const t = useTranslations('app.live')
  const tScribe = useTranslations('scribe')
  const tc = useTranslations('app.common')

  const consent = (
    <Dialog
      open={phase === 'consent'}
      onOpenChange={(open) => {
        if (!open) onCancelConsent()
      }}
      size="lg"
      title={tScribe('consent.title')}
      description={`${tScribe('consent.versionLabel')}: ${tScribe('consent.version')}`}
      closeLabel={tc('close')}
      footer={
        <>
          <Button tone="quiet" onClick={onCancelConsent} disabled={busy}>
            {tScribe('consent.cancel')}
          </Button>
          <Button tone="primary" loading={busy} disabled={!agreed || busy} onClick={onConfirmConsent}>
            {tScribe('consent.agree')}
          </Button>
        </>
      }
    >
      <div
        className="yd-consent-text"
        tabIndex={0}
        role="region"
        aria-label={tScribe('consent.title')}
      >
        <Markdown source={tScribe('consent.markdown')} className="yd-md" />
      </div>
      <label className="yd-consent-agree">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(event) => onAgreedChange(event.target.checked)}
        />
        <span>{tScribe('consent.agreeCheckbox')}</span>
      </label>
    </Dialog>
  )

  if (onLiveClass) return consent

  if (phase === 'recording' || phase === 'paused') {
    const paused = phase === 'paused'
    return (
      <>
        {consent}
        <div className="yd-dock" role="group" aria-label={t('dock.label')} data-connection={connection}>
          <Link href={routes.live()} className="yd-dock-main" aria-label={t('dock.back')}>
            <span className="yd-dock-dot" data-paused={paused ? '' : undefined} aria-hidden="true" />
            <span className="yd-dock-state">{paused ? t('panel.paused') : t('panel.recording')}</span>
            <Elapsed startedAt={startedAt} now={now} className="yd-dock-timer" />
          </Link>
          <Button
            tone="danger-solid"
            size="sm"
            icon={<Square size={14} strokeWidth={1.75} aria-hidden="true" />}
            onClick={onStop}
          >
            {t('panel.end')}
          </Button>
        </div>
      </>
    )
  }

  if (phase === 'processing') {
    return (
      <>
        {consent}
        <div className="yd-dock yd-dock-card" role="status" aria-live="polite">
          <div className="yd-dock-head">
            <p className="yd-dock-title">
              <Loader2 size={16} strokeWidth={1.75} className="yd-spin" aria-hidden="true" />
              {tScribe('processing.title')}
            </p>
            <IconButton
              label={t('dock.dismiss')}
              tone="ghost"
              size="sm"
              onClick={onReset}
              icon={<X size={16} strokeWidth={1.75} aria-hidden="true" />}
            />
          </div>
          <p className="yd-dock-text">{tScribe('processing.body')}</p>
          {recapHref ? (
            <div className="yd-dock-actions">
              <LinkButton href={recapHref} tone="quiet" size="sm">
                {t('dock.open')}
              </LinkButton>
            </div>
          ) : null}
        </div>
      </>
    )
  }

  if (phase === 'complete') {
    return (
      <>
        {consent}
        <div className="yd-dock yd-dock-card" role="status">
          <div className="yd-dock-head">
            <p className="yd-dock-title">
              <CircleCheck size={16} strokeWidth={1.75} className="yd-dock-ok" aria-hidden="true" />
              {t('dock.doneTitle')}
            </p>
            <IconButton
              label={t('dock.dismiss')}
              tone="ghost"
              size="sm"
              onClick={onReset}
              icon={<X size={16} strokeWidth={1.75} aria-hidden="true" />}
            />
          </div>
          <p className="yd-dock-text">{t('dock.doneBody')}</p>
          {recapHref ? (
            <div className="yd-dock-actions">
              <LinkButton href={recapHref} tone="primary" size="sm" onClick={onReset}>
                {t('dock.open')}
              </LinkButton>
            </div>
          ) : null}
        </div>
      </>
    )
  }

  if (phase === 'error') {
    return (
      <>
        {consent}
        <div className="yd-dock yd-dock-card" role="alert">
          <p className="yd-dock-title" data-tone="danger">
            <TriangleAlert size={16} strokeWidth={1.75} aria-hidden="true" />
            {t('error.title')}
          </p>
          <p className="yd-dock-text">{errorMessage ?? t('error.fallback')}</p>
          <div className="yd-dock-actions">
            <Button tone="primary" size="sm" onClick={onRetry}>
              {t('error.retry')}
            </Button>
            <a
              className="yd-btn"
              data-tone="quiet"
              data-size="sm"
              href={tScribe('micError.docsUrl')}
              target="_blank"
              rel="noreferrer"
            >
              {t('error.help')}
            </a>
            <Button tone="ghost" size="sm" onClick={onReset}>
              {t('error.cancel')}
            </Button>
          </div>
        </div>
      </>
    )
  }

  return consent
}

function ConnectedDock() {
  const pathname = usePathname() ?? ''
  const controller = useScribe()

  const phase = useScribeStore((s) => s.phase)
  const connection = useScribeStore((s) => s.connection)
  const sessionId = useScribeStore((s) => s.sessionId)
  const startedAt = useScribeStore((s) => s.startedAt)
  const micError = useScribeStore((s) => s.micError)
  const error = useScribeStore((s) => s.error)
  const cancelStart = useScribeStore((s) => s.cancelStart)
  const reset = useScribeStore((s) => s.reset)
  const setPhase = useScribeStore((s) => s.setPhase)
  const setSummaries = useScribeStore((s) => s.setSummaries)

  const [agreed, setAgreed] = useState(false)

  const recapHref = sessionId ? routes.recap(sessionId) : null
  const onOwnRecap = recapHref !== null && pathname === recapHref

  // Poll summaries while processing; flip to complete when they land.
  const summaries = useSessionSummaries(sessionId ?? undefined, phase === 'processing' || phase === 'complete')

  useEffect(() => {
    if (summaries.data && phase === 'processing') {
      setSummaries(summaries.data)
      setPhase('complete')
    }
  }, [summaries.data, phase, setSummaries, setPhase])

  useEffect(() => {
    if (phase !== 'consent') setAgreed(false)
  }, [phase])

  // The recap of this very session is open: it has taken over from the dock.
  useEffect(() => {
    if (onOwnRecap && phase === 'complete') reset()
  }, [onOwnRecap, phase, reset])

  return (
    <RecorderDockView
      phase={onOwnRecap && phase === 'processing' ? 'idle' : phase}
      onLiveClass={isFocusPath(pathname)}
      startedAt={startedAt}
      connection={connection}
      errorMessage={micError ?? error}
      recapHref={recapHref}
      busy={controller.isBusy}
      agreed={agreed}
      onAgreedChange={setAgreed}
      onCancelConsent={cancelStart}
      onConfirmConsent={() => void controller.confirmConsent()}
      onStop={() => void controller.endSession()}
      onRetry={() => void controller.retryMic()}
      onReset={reset}
    />
  )
}

/**
 * The floating recorder, mounted once in the shell. It renders nothing while
 * the scribe is idle, so it never needs the controller then.
 */
export function RecorderDock() {
  const phase = useScribeStore((s) => s.phase)
  if (phase === 'idle') return null
  return <ConnectedDock />
}
