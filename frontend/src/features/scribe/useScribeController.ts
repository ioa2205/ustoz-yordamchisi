'use client'

import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { useScribeStore } from './scribe-store'
import { useAudioCapture, blobToBase64 } from './useAudioCapture'
import { useScribeSocket } from './useScribeSocket'
import { useCreateBookmark, useCreateConsents, useCreateScribeSession, useEndScribeSession } from './hooks'

export interface ScribeController {
  level: number
  micError: ReturnType<typeof useAudioCapture>['error']
  /** From the consent modal "I agree": create session + consents, then record. */
  confirmConsent: () => Promise<void>
  retryMic: () => Promise<void>
  /** Bookmark the live position, or an explicit offset (e.g. a clicked chunk). */
  addBookmark: (atSeconds?: number) => void
  togglePause: () => void
  endSession: () => Promise<void>
  isBusy: boolean
}

/**
 * The single orchestrator for a ClassScribe session. Instantiated once (inside
 * the floating widget) and wires the audio recorder to the `/scribe` socket and
 * the REST surface, publishing all state into {@link useScribeStore} so the
 * widget and LiveClassMode render the same source of truth.
 */
export function useScribeController(): ScribeController {
  const t = useTranslations('scribe')
  const phase = useScribeStore((s) => s.phase)
  const sessionId = useScribeStore((s) => s.sessionId)
  const setSession = useScribeStore((s) => s.setSession)
  const setPhase = useScribeStore((s) => s.setPhase)
  const setMicError = useScribeStore((s) => s.setMicError)
  const setError = useScribeStore((s) => s.setError)
  const addBookmarkToStore = useScribeStore((s) => s.addBookmark)

  const sessionIdRef = useRef<string | null>(sessionId)
  sessionIdRef.current = sessionId
  const startedAtRef = useRef<number | null>(null)
  const seqRef = useRef(0)

  const createSession = useCreateScribeSession()
  const createConsents = useCreateConsents()
  const createBookmark = useCreateBookmark()
  const endSessionMutation = useEndScribeSession()

  const capture = useAudioCapture({
    onChunk: (blob, mimeType) => {
      const id = sessionIdRef.current
      if (!id) return
      const sequence = seqRef.current
      seqRef.current += 1
      void blobToBase64(blob).then((base64) => {
        sendChunkRef.current({ sessionId: id, sequence, mimeType, base64 })
      })
    },
  })

  const endSession = useCallback(async () => {
    const id = sessionIdRef.current
    capture.stop()
    if (!id) {
      setPhase('idle')
      return
    }
    setPhase('processing')
    try {
      await endSessionMutation.mutateAsync({ id })
    } catch {
      // The session may already be ending server-side; keep showing processing
      // so summary polling can still resolve it.
    }
  }, [capture, endSessionMutation, setPhase])

  const handleForceEnd = useCallback(
    (reason: 'offline') => {
      if (reason === 'offline') {
        void import('@app/ui/toast').then(({ toast }) => toast.warning(t('toast.connectionLost')))
      }
      void endSession()
    },
    [endSession, t],
  )

  const active = (phase === 'recording' || phase === 'paused') && Boolean(sessionId)
  const { sendChunk } = useScribeSocket({ sessionId, active, onForceEnd: handleForceEnd })
  const sendChunkRef = useRef(sendChunk)
  sendChunkRef.current = sendChunk

  // Mirror the mic-capture error into the store so the widget can render it.
  useEffect(() => {
    if (capture.error) setMicError(captureErrorMessage(capture.error))
  }, [capture.error, setMicError])

  const startRecording = useCallback(async () => {
    setMicError(null)
    startedAtRef.current = Date.now()
    useScribeStore.setState({ startedAt: startedAtRef.current })
    seqRef.current = 0
    setPhase('recording')
    const ok = await capture.start()
    if (!ok) setPhase('error')
  }, [capture, setMicError, setPhase])

  const confirmConsent = useCallback(async () => {
    const { classroomId, linkedLessonPlanId } = useScribeStore.getState()
    try {
      const created = await createSession.mutateAsync({
        consentVersion: CONSENT_VERSION,
        ...(classroomId ? { classroomId } : {}),
        ...(linkedLessonPlanId ? { linkedLessonPlanId } : {}),
      })
      setSession(created.sessionId)
      sessionIdRef.current = created.sessionId
      await createConsents.mutateAsync({
        id: created.sessionId,
        body: {
          teacherConsent: true,
          ipAddress: 'client-reported',
          userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 512) : 'unknown',
        },
      })
      await startRecording()
    } catch (err) {
      setError(errorMessage(err))
    }
  }, [createSession, createConsents, setSession, setError, startRecording])

  const retryMic = useCallback(async () => {
    setMicError(null)
    await startRecording()
  }, [setMicError, startRecording])

  const addBookmark = useCallback((atSecondsOverride?: number) => {
    const id = sessionIdRef.current
    if (!id || startedAtRef.current === null) return
    const atSeconds =
      atSecondsOverride !== undefined
        ? Math.max(0, atSecondsOverride)
        : Math.max(0, (Date.now() - startedAtRef.current) / 1000)
    createBookmark.mutate(
      { id, atSeconds },
      {
        onSuccess: (bookmark) => {
          addBookmarkToStore(bookmark)
          void import('@app/ui/toast').then(({ toast }) => toast.success(t('toast.bookmarkAdded')))
        },
      },
    )
  }, [createBookmark, addBookmarkToStore, t])

  const togglePause = useCallback(() => {
    if (phase === 'recording') {
      capture.pause()
      setPhase('paused')
    } else if (phase === 'paused') {
      capture.resume()
      setPhase('recording')
    }
  }, [phase, capture, setPhase])

  const isBusy = createSession.isPending || createConsents.isPending

  return useMemo(
    () => ({
      level: capture.level,
      micError: capture.error,
      confirmConsent,
      retryMic,
      addBookmark,
      togglePause,
      endSession,
      isBusy,
    }),
    [
      capture.level,
      capture.error,
      confirmConsent,
      retryMic,
      addBookmark,
      togglePause,
      endSession,
      isBusy,
    ],
  )
}

/** Consent policy version — keep in lockstep with the backend default. */
export const CONSENT_VERSION = '2026-01-15'

function captureErrorMessage(error: NonNullable<ReturnType<typeof useAudioCapture>['error']>): string {
  switch (error) {
    case 'permission-denied':
      return 'Microphone permission was denied.'
    case 'no-device':
      return 'No microphone was found.'
    case 'insecure-context':
      return 'Recording requires a secure (https) connection.'
    case 'unsupported':
      return 'Your browser does not support audio recording.'
    default:
      return 'Could not start the microphone.'
  }
}

function errorMessage(err: unknown): string {
  if (err && typeof err === 'object' && 'message' in err && typeof (err as { message: unknown }).message === 'string') {
    return (err as { message: string }).message
  }
  return 'Something went wrong starting the session.'
}
