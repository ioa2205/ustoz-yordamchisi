import { create } from 'zustand'
import type { ScribeBookmark, ScribeSummaries } from '@app/types'
import type { ScribeConnection, ScribePhase, TranscriptEntry } from './types'

/** Options passed when something (the widget button or LiveClassMode) asks to begin a session. */
export interface StartOptions {
  linkedLessonPlanId?: string | null
  classroomId?: string | null
}

interface ScribeState {
  phase: ScribePhase
  connection: ScribeConnection
  sessionId: string | null
  classroomId: string | null
  linkedLessonPlanId: string | null
  startedAt: number | null
  micError: string | null
  error: string | null
  transcript: TranscriptEntry[]
  bookmarks: ScribeBookmark[]
  summaries: ScribeSummaries | null
  audioUrl: string | null
  minimized: boolean
  /**
   * Bumped to ask the (single) controller to open the consent modal. Carrying
   * an incrementing token lets LiveClassMode trigger a start even when the
   * widget is already mounted and idle.
   */
  startToken: number
  startOptions: StartOptions | null

  requestStart: (opts?: StartOptions) => void
  cancelStart: () => void
  setPhase: (phase: ScribePhase) => void
  setConnection: (connection: ScribeConnection) => void
  setSession: (sessionId: string) => void
  setMicError: (message: string | null) => void
  setError: (message: string | null) => void
  appendTranscript: (entry: TranscriptEntry) => void
  setBookmarks: (bookmarks: ScribeBookmark[]) => void
  addBookmark: (bookmark: ScribeBookmark) => void
  setSummaries: (summaries: ScribeSummaries | null) => void
  setAudioUrl: (url: string | null) => void
  setMinimized: (minimized: boolean) => void
  reset: () => void
}

const initialSessionState = {
  phase: 'idle' as ScribePhase,
  connection: 'idle' as ScribeConnection,
  sessionId: null,
  classroomId: null,
  linkedLessonPlanId: null,
  startedAt: null,
  micError: null,
  error: null,
  transcript: [] as TranscriptEntry[],
  bookmarks: [] as ScribeBookmark[],
  summaries: null,
  audioUrl: null,
  minimized: false,
}

export const useScribeStore = create<ScribeState>((set) => ({
  ...initialSessionState,
  startToken: 0,
  startOptions: null,

  requestStart: (opts) =>
    set((s) => ({
      ...initialSessionState,
      phase: 'consent',
      classroomId: opts?.classroomId ?? null,
      linkedLessonPlanId: opts?.linkedLessonPlanId ?? null,
      startToken: s.startToken + 1,
      startOptions: opts ?? {},
    })),
  cancelStart: () => set({ phase: 'idle', startOptions: null }),
  setPhase: (phase) => set({ phase }),
  setConnection: (connection) => set({ connection }),
  setSession: (sessionId) => set({ sessionId }),
  setMicError: (micError) => set({ micError, ...(micError ? { phase: 'error' } : {}) }),
  setError: (error) => set({ error, ...(error ? { phase: 'error' } : {}) }),
  appendTranscript: (entry) =>
    set((s) => {
      const index = s.transcript.findIndex((t) => t.sequence === entry.sequence)
      if (index === -1) {
        const next = [...s.transcript, entry].sort((a, b) => a.sequence - b.sequence)
        return { transcript: next }
      }
      const next = s.transcript.slice()
      next[index] = entry
      return { transcript: next }
    }),
  setBookmarks: (bookmarks) => set({ bookmarks }),
  addBookmark: (bookmark) =>
    set((s) =>
      s.bookmarks.some((b) => b.id === bookmark.id)
        ? s
        : { bookmarks: [...s.bookmarks, bookmark].sort((a, b) => a.atSeconds - b.atSeconds) },
    ),
  setSummaries: (summaries) => set({ summaries }),
  setAudioUrl: (audioUrl) => set({ audioUrl }),
  setMinimized: (minimized) => set({ minimized }),
  reset: () => set({ ...initialSessionState, startOptions: null }),
}))
