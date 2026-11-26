'use client'

import { useState } from 'react'
import { Card, CardHead, PageHead, Skeleton } from '@/components/desk'
import { RecorderDockView } from '@/components/desk-shell/RecorderDockActive'
import type { ScribePhase } from '@/features/scribe/types'
import {
  PREVIEW_NOW,
  PREVIEW_STARTED_AT,
  type RecorderPreviewPhase,
} from '@/surfaces/live/fixtures'

const noop = () => {}

/** The dock over a neutral page, so it is judged where it will sit. */
export function RecorderPreview({ phase }: { phase: RecorderPreviewPhase }) {
  const [agreed, setAgreed] = useState(false)
  const scribePhase: ScribePhase = phase
  return (
    <div className="yd-page-state">
      <PageHead title="Any page" soft="with the recorder in the corner" />
      <Card>
        <CardHead title="Page content" />
        <div style={{ display: 'grid', gap: 10, padding: '0 20px 20px' }}>
          <Skeleton height={14} width="80%" />
          <Skeleton height={14} width="64%" />
          <Skeleton height={14} width="72%" />
        </div>
      </Card>
      <RecorderDockView
        phase={scribePhase}
        onLiveClass={false}
        startedAt={PREVIEW_STARTED_AT}
        now={PREVIEW_NOW}
        connection="live"
        errorMessage={
          phase === 'error'
            ? 'Microphone access was denied. Allow it in the browser’s site settings.'
            : null
        }
        recapHref="/app/live/preview-session"
        busy={false}
        agreed={agreed}
        onAgreedChange={setAgreed}
        onCancelConsent={noop}
        onConfirmConsent={noop}
        onStop={noop}
        onRetry={noop}
        onReset={noop}
      />
    </div>
  )
}
