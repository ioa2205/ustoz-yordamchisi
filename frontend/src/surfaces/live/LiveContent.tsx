'use client'

import '@/styles/desk-live.css'
import type { ScribeConnection, ScribePhase, TranscriptEntry } from '@/features/scribe/types'
import { FocusBar } from './parts/FocusBar'
import { LessonPick, type LessonRow } from './parts/LessonPick'
import { RecorderPanel, type RecorderVariant } from './parts/RecorderPanel'
import { Transcript } from './parts/Transcript'

export type LiveScreen = 'pick' | 'ready' | 'recording' | 'processing' | 'error'

export interface LiveContentProps {
  screen: LiveScreen
  phase: ScribePhase
  title: string
  lessons: readonly LessonRow[]
  lessonsLoading: boolean
  startedAt: number | null
  /** Freezes the timer (previews). */
  now?: number | undefined
  level: number
  connection: ScribeConnection
  transcript: readonly TranscriptEntry[]
  bookmarkCount: number
  errorMessage: string | null
  recapHref?: string | null | undefined
  onPickLesson: (row: LessonRow | null) => void
  onStart: () => void
  onLeave: () => void
  onBookmark: (atSeconds?: number) => void
  onTogglePause: () => void
  onEnd: () => void
  onRetry: () => void
  onCancel: () => void
  onReset?: (() => void) | undefined
}

function variantOf(screen: LiveScreen, phase: ScribePhase): RecorderVariant {
  if (screen === 'recording') return phase === 'paused' ? 'paused' : 'recording'
  if (screen === 'processing') return 'processing'
  if (screen === 'error') return 'error'
  return 'ready'
}

/** Focus mode, from props only: the bar, then the lesson pick or the night panel and the notes. */
export function LiveContent(props: LiveContentProps) {
  const { screen } = props
  return (
    <div className="yd-live">
      <FocusBar title={props.title} onLeave={props.onLeave} />
      <div className="yd-live-body" data-split={screen === 'recording' ? '' : undefined}>
        {screen === 'pick' ? (
          <LessonPick
            lessons={props.lessons}
            loading={props.lessonsLoading}
            onPick={props.onPickLesson}
          />
        ) : (
          <>
            <RecorderPanel
              variant={variantOf(screen, props.phase)}
              level={props.level}
              connection={props.connection}
              startedAt={props.startedAt}
              now={props.now}
              bookmarkCount={props.bookmarkCount}
              errorMessage={props.errorMessage}
              recapHref={props.recapHref}
              onStart={props.onStart}
              onBookmark={() => props.onBookmark()}
              onTogglePause={props.onTogglePause}
              onEnd={props.onEnd}
              onRetry={props.onRetry}
              onCancel={props.onCancel}
              onReset={props.onReset}
            />
            {screen === 'recording' ? (
              <Transcript entries={props.transcript} onMark={(at) => props.onBookmark(at)} />
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}
