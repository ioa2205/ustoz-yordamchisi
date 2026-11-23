'use client'

import { useCallback, useEffect, useRef } from 'react'
import type { Socket } from 'socket.io-client'
import { useNamespaceSocket } from '@/lib/realtime/useNamespaceSocket'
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
 * Owns the `/scribe` socket for an active session. The connection lifecycle
 * (scoped-token handshake, TOKEN_EXPIRED re-mint, teardown) is delegated to the
 * shared {@link useNamespaceSocket}; this hook layers on the scribe-specific
 * behavior:
 *  - a {@link ChunkQueue} so chunks emitted while offline replay in order on
 *    reconnect (the server dedupes by `sequence`, so this never duplicates);
 *  - join-on-connect with an ack, and last-acked-sequence persistence in IndexedDB;
 *  - a 30 s offline grace timer that ends the session via `onForceEnd`.
 */
export function useScribeSocket(args: {
  sessionId: string | null
  active: boolean
  onForceEnd: (reason: 'offline') => void
}): ScribeSocketControls {
  const { sessionId, active, onForceEnd } = args

  const socketRef = useRef<Socket | null>(null)
  const queueRef = useRef(new ChunkQueue())
  const offlineTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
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

  const enabled = active && Boolean(sessionId)

  // Reflect 'connecting'/'idle' around the socket's lifetime and resume the
  // chunk backlog from the last acknowledged sequence after a reload. The socket
  // lifecycle itself is owned by useNamespaceSocket below; this effect's cleanup
  // runs after that hook's teardown, so it clears any offline timer the
  // disconnect handler started and lands the connection state back on 'idle'.
  useEffect(() => {
    if (!enabled || !sessionId) return
    setConnection('connecting')
    void getLastAckedSequence(sessionId).then((seq) => {
      if (seq !== null) queueRef.current.ackThrough(seq)
    })
    return () => {
      clearOfflineTimer()
      joinedRef.current = false
      setConnection('idle')
    }
  }, [enabled, sessionId, setConnection, clearOfflineTimer])

  const { socket } = useNamespaceSocket({
    namespace: 'scribe',
    enabled,
    keepAliveWhenHidden: true,
    registerHandlers: (s) => {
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
    },
    onConnect: (s) => {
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
    },
    onDisconnect: () => {
      joinedRef.current = false
      setConnection('reconnecting')
      clearOfflineTimer()
      offlineTimerRef.current = setTimeout(() => {
        setConnection('offline')
        onForceEndRef.current('offline')
      }, OFFLINE_GRACE_MS)
    },
    onError: () => setConnection('reconnecting'),
  })

  // Keep the ref that the synchronous flush/sendChunk path reads in sync with
  // the socket owned by useNamespaceSocket.
  socketRef.current = socket

  return { sendChunk }
}
