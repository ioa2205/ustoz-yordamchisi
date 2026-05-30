import type { ScribeBookmark, ScribeSummaries } from '@app/types'

/** Lifecycle of the floating ClassScribe widget. */
export type ScribePhase =
  | 'idle'
  | 'consent'
  | 'recording'
  | 'paused'
  | 'processing'
  | 'complete'
  | 'error'

/** Socket health, surfaced as a small badge while recording. */
export type ScribeConnection = 'idle' | 'connecting' | 'live' | 'reconnecting' | 'offline'

/** A transcript delta as held client-side (deduped by `sequence`). */
export interface TranscriptEntry {
  sequence: number
  text: string
  isFinal: boolean
  startMs: number
  endMs: number
  speakerLabel: string
}

/** One audio frame queued for (re)delivery over the socket. */
export interface AudioChunkPayload {
  sessionId: string
  sequence: number
  mimeType: string
  base64: string
}

export type { ScribeBookmark, ScribeSummaries }
