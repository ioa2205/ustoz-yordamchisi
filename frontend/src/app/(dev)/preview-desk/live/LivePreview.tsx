'use client'

import { LiveContent } from '@/surfaces/live/LiveContent'
import {
  liveSeed,
  PREVIEW_NOW,
  PREVIEW_STARTED_AT,
  type LivePreviewState,
} from '@/surfaces/live/fixtures'

const noop = () => {}

export function LivePreview({ state }: { state: LivePreviewState }) {
  const seed = liveSeed(state)
  return (
    <LiveContent
      screen={seed.screen}
      phase={seed.phase}
      title={state === 'pick' ? 'Live lesson' : 'Quadratic equations'}
      lessons={seed.lessons}
      lessonsLoading={false}
      startedAt={PREVIEW_STARTED_AT}
      now={PREVIEW_NOW}
      level={0.55}
      connection={seed.connection}
      transcript={seed.transcript}
      bookmarkCount={seed.bookmarkCount}
      errorMessage={null}
      onPickLesson={noop}
      onStart={noop}
      onLeave={noop}
      onBookmark={noop}
      onTogglePause={noop}
      onEnd={noop}
      onRetry={noop}
      onCancel={noop}
    />
  )
}
