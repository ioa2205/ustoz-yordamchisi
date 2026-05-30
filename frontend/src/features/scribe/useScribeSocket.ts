'use client'

import { useCallback, useEffect, useRef } from 'react'
import { useSession } from 'next-auth/react'
import { io, type Socket } from 'socket.io-client'
import { env } from '@/lib/env'
import { api, call } from '@/lib/api/client'
import { ChunkQueue } from './ChunkQueue'
import { getLastAckedSequence, setLastAckedSequence } from './sequence-store'
import { useScribeStore } from './scribe-store'
import type { AudioChunkPayload } from './types'

/** End the session if the socket stays down this long mid-recording. */
const OFFLINE_GRACE_MS = 30_000

interface Ack {
  ok: boolean
  error?: string
}

interface TranscriptDelta {
  sessionId: string
  sequence: number
  text: string
  isFinal: boolean
  startMs: number
  endMs: number
  speakerLabel: string
}

export interface ScribeSocketControls {
  /** Queue + best-effort emit one audio frame. Survives disconnects. */
  sendChunk: (chunk: AudioChunkPayload) => void
}

/**
 * Owns the `/scribe` socket for an active session. Mirrors the app's socket
 * pattern (short-lived minted token, TOKEN_EXPIRED re-mint) and layers in:
 *  - a {@link ChunkQueue} so chunks emitted while offline replay in order on
 *    reconnect (the server dedupes by `sequence`, so this never duplicates);
 *  - last-acked-sequence persistence in IndexedDB;
 *  - a 30 s offline grace timer that ends the session via `onForceEnd`.
 */
export function useScribeSocket(args: {
  sessionId: string | null
  active: boolean
  onForceEnd: (reason: 'offline') => void
}): ScribeSocketControls {
  const { sessionId, active, onForceEnd } = args
  const { data: session, status } = useSession()
  const accessToken = session?.accessToken

  const socketRef = useRef<Socket | null>(null)
  const queueRef = useRef(new ChunkQueue())
  const offlineTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const joinedRef = useRef(false)

  const setConnection = useScribeStore((s) => s.setConnection)
  const appendTranscript = useScribeStore((s) => s.appendTranscript)

  const onForceEndRef = useRef(onForceEnd)
  onForceEndRef.current = onForceEnd

  const clearOfflineTimer = useCallback(() => {
    if (offlineTimerRef.current) clearTimeout(offlineTimerRef.current)
    offlineTimerRef.current = null
  }, [])

  const flush = useCallback(() => {
    const socket = socketRef.current
    if (!socket?.connected || !joinedRef.current || !sessionId) return
    for (const chunk of queueRef.current.pending()) {
      socket.emit('audioChunk', chunk, (ack: Ack | undefined) => {
        if (ack?.ok) {
          queueRef.current.ack(chunk.sequence)
          void setLastAckedSequence(sessionId, chunk.sequence)
        }
      })
    }
  }, [sessionId])

  const sendChunk = useCallback(
    (chunk: AudioChunkPayload) => {
      queueRef.current.enqueue(chunk)
      flush()
    },
    [flush],
  )

  useEffect(() => {
    if (!active || !sessionId || status !== 'authenticated' || !accessToken) return
    let cancelled = false
    const queue = queueRef.current

    async function connect(): Promise<void> {
      try {
        const data = await call(
          api.POST('/auth/socket-token', {
            headers: { authorization: `Bearer ${accessToken ?? ''}` },
          }),
        )
        if (cancelled) return
        setConnection('connecting')

        const s = io(`${env.apiBaseUrl().replace(/\/api\/v1$/, '')}/scribe`, {
          auth: { token: data.token },
          transports: ['websocket'],
          reconnection: true,
        })
        socketRef.current = s

        s.on('connect', () => {
          joinedRef.current = false
          s.emit('joinSession', { sessionId }, (ack: Ack | undefined) => {
            if (ack?.ok) {
              joinedRef.current = true
              clearOfflineTimer()
              setConnection('live')
              flush()
            } else {
              setConnection('reconnecting')
            }
          })
        })

        s.on('disconnect', () => {
          joinedRef.current = false
          setConnection('reconnecting')
          clearOfflineTimer()
          offlineTimerRef.current = setTimeout(() => {
            setConnection('offline')
            onForceEndRef.current('offline')
          }, OFFLINE_GRACE_MS)
        })

        s.on('connect_error', (err: Error & { data?: { code?: string } }) => {
          if (err?.data?.code === 'TOKEN_EXPIRED') {
            s.disconnect()
            if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current)
            reconnectTimerRef.current = setTimeout(() => void connect(), 500)
          }
        })

        s.on('transcriptDelta', (delta: TranscriptDelta) => {
          if (delta.sessionId !== sessionId) return
          appendTranscript({
            sequence: delta.sequence,
            text: delta.text,
            isFinal: delta.isFinal,
            startMs: delta.startMs,
            endMs: delta.endMs,
            speakerLabel: delta.speakerLabel ?? 'unknown',
          })
        })
      } catch {
        setConnection('reconnecting')
      }
    }

    // Resume from the last acknowledged sequence after a reload.
    void getLastAckedSequence(sessionId).then((seq) => {
      if (seq !== null) queue.ackThrough(seq)
    })
    void connect()

    return () => {
      cancelled = true
      clearOfflineTimer()
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current)
      socketRef.current?.disconnect()
      socketRef.current = null
      joinedRef.current = false
      setConnection('idle')
    }
  }, [active, sessionId, status, accessToken, appendTranscript, setConnection, clearOfflineTimer, flush])

  return { sendChunk }
}
