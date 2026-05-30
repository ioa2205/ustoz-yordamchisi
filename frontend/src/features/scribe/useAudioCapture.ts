'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

export type AudioCaptureError =
  | 'permission-denied'
  | 'no-device'
  | 'insecure-context'
  | 'unsupported'
  | 'unknown'

export interface UseAudioCaptureOptions {
  /** Called once per `dataavailable` tick with the raw audio blob. */
  onChunk: (blob: Blob, mimeType: string) => void
  /** Timeslice for `MediaRecorder.start` — 1 s balances latency vs overhead. */
  timesliceMs?: number
}

export interface AudioCaptureControls {
  start: () => Promise<boolean>
  stop: () => void
  pause: () => void
  resume: () => void
  /** Smoothed input level, 0..1, for the meter. */
  level: number
  recording: boolean
  paused: boolean
  error: AudioCaptureError | null
}

function pickMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return ''
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type
  }
  return ''
}

function classifyError(err: unknown): AudioCaptureError {
  const name = (err as { name?: string })?.name
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'permission-denied'
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') return 'no-device'
  return 'unknown'
}

/**
 * Wraps `getUserMedia` + `MediaRecorder` (1 s timeslice) and a Web Audio
 * analyser for the level meter. The mic prompt fires on `start()` — never on
 * mount — so a returning teacher clicks once.
 */
export function useAudioCapture(options: UseAudioCaptureOptions): AudioCaptureControls {
  const { onChunk, timesliceMs = 1000 } = options
  const onChunkRef = useRef(onChunk)
  onChunkRef.current = onChunk

  const streamRef = useRef<MediaStream | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const rafRef = useRef<number | null>(null)

  const [recording, setRecording] = useState(false)
  const [paused, setPaused] = useState(false)
  const [level, setLevel] = useState(0)
  const [error, setError] = useState<AudioCaptureError | null>(null)

  const teardown = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    recorderRef.current?.state !== 'inactive' && recorderRef.current?.stop()
    recorderRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    void audioCtxRef.current?.close().catch(() => undefined)
    audioCtxRef.current = null
    analyserRef.current = null
    setRecording(false)
    setPaused(false)
    setLevel(0)
  }, [])

  useEffect(() => () => teardown(), [teardown])

  const monitorLevel = useCallback(() => {
    const analyser = analyserRef.current
    if (!analyser) return
    const data = new Uint8Array(analyser.frequencyBinCount)
    const tick = () => {
      analyser.getByteTimeDomainData(data)
      let peak = 0
      for (let i = 0; i < data.length; i += 1) {
        peak = Math.max(peak, Math.abs(data[i]! - 128) / 128)
      }
      setLevel((prev) => prev * 0.7 + peak * 0.3)
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
  }, [])

  const start = useCallback(async (): Promise<boolean> => {
    setError(null)
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError(typeof window !== 'undefined' && !window.isSecureContext ? 'insecure-context' : 'unsupported')
      return false
    }
    if (typeof MediaRecorder === 'undefined') {
      setError('unsupported')
      return false
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      })
      streamRef.current = stream

      const mimeType = pickMimeType()
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      recorderRef.current = recorder
      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          onChunkRef.current(event.data, recorder.mimeType || mimeType || 'audio/webm')
        }
      }
      recorder.start(timesliceMs)

      try {
        const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (Ctx) {
          const ctx = new Ctx()
          audioCtxRef.current = ctx
          const source = ctx.createMediaStreamSource(stream)
          const analyser = ctx.createAnalyser()
          analyser.fftSize = 512
          source.connect(analyser)
          analyserRef.current = analyser
          monitorLevel()
        }
      } catch {
        // Level meter is cosmetic; recording continues without it.
      }

      setRecording(true)
      setPaused(false)
      return true
    } catch (err) {
      setError(classifyError(err))
      teardown()
      return false
    }
  }, [monitorLevel, teardown, timesliceMs])

  const stop = useCallback(() => teardown(), [teardown])

  const pause = useCallback(() => {
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.pause()
      setPaused(true)
    }
  }, [])

  const resume = useCallback(() => {
    if (recorderRef.current?.state === 'paused') {
      recorderRef.current.resume()
      setPaused(false)
    }
  }, [])

  return { start, stop, pause, resume, level, recording, paused, error }
}

/** Browser-safe base64 of a Blob, for the socket `audioChunk` payload. */
export async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary)
}
