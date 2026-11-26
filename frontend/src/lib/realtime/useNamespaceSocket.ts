'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useSession } from 'next-auth/react'
import type { Socket } from 'socket.io-client'
import { env } from '../env'
import { api, call } from '../api/client'
import { useBrowserActivity } from '../runtime/BrowserActivityProvider'
import {
  getImpersonationToken,
  subscribeImpersonation,
} from '../api/impersonation-token'

/**
 * Shared Socket.IO namespace connection lifecycle.
 *
 * Every realtime surface in the app (`/jobs`, `/notifications`, `/scribe`,
 * `/admin`) used to re-implement the same handshake by hand. This hook owns the
 * common parts so each consumer only wires its own domain events:
 *
 *  - connect only when the session is authenticated (plus an optional `enabled`
 *    gate, e.g. scribe only connects while recording);
 *  - mint a short-lived, scoped socket token via `POST /auth/socket-token`
 *    rather than putting the long-lived bearer on the wire;
 *  - reconnect with a freshly minted token on `connect_error` /
 *    `code: 'TOKEN_EXPIRED'` (500 ms backoff);
 *  - tear everything down on unmount, sign-out, or when `enabled` flips off.
 *
 * Consumers attach their listeners in {@link UseNamespaceSocketOptions.registerHandlers}
 * (called once per created socket) and react to lifecycle via `onConnect` /
 * `onDisconnect` / `onError`. The hook also tracks a `connected` boolean for the
 * provider-style consumers that expose it through context.
 */
export interface UseNamespaceSocketOptions {
  /** Namespace path segment, e.g. `'jobs'` → `<origin>/jobs`. */
  namespace: string
  /** Extra gate beyond authentication; defaults to `true`. */
  enabled?: boolean
  /** Defer connection until the document has loaded and the main thread is idle. */
  defer?: boolean
  /** Live recording must continue when the teacher switches tabs. */
  keepAliveWhenHidden?: boolean
  /** Attach domain event listeners. Runs once, right after the socket is created. */
  registerHandlers?: (socket: Socket) => void
  /** Runs on every `connect` (after the internal `connected` flag is set). */
  onConnect?: (socket: Socket) => void
  /** Runs on every `disconnect` (after the internal `connected` flag is cleared). */
  onDisconnect?: (socket: Socket) => void
  /** Runs on `connect_error` (after the TOKEN_EXPIRED re-mint is scheduled) and on a mint failure. */
  onError?: (err: Error & { data?: { code?: string } }) => void
}

export interface NamespaceSocket {
  socket: Socket | null
  connected: boolean
}

export function useNamespaceSocket(options: UseNamespaceSocketOptions): NamespaceSocket {
  const { namespace, enabled = true, defer = false, keepAliveWhenHidden = false } = options
  const browserActive = useBrowserActivity()
  const shouldConnect = enabled && (browserActive || keepAliveWhenHidden)
  const { data: session, status } = useSession()
  const accessToken = session?.accessToken
  // While an admin impersonates a user, the socket must connect as the *target*
  // user, not the admin. We subscribe reactively so starting/ending impersonation
  // tears down the old socket and re-mints a token under the new identity.
  const impersonationToken = useSyncExternalStore(
    subscribeImpersonation,
    getImpersonationToken,
    () => null,
  )

  const [socket, setSocket] = useState<Socket | null>(null)
  const [connected, setConnected] = useState(false)
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Keep the latest callbacks in refs so a consumer passing inline closures
  // doesn't tear down and re-establish the socket on every render.
  const registerHandlersRef = useRef(options.registerHandlers)
  registerHandlersRef.current = options.registerHandlers
  const onConnectRef = useRef(options.onConnect)
  onConnectRef.current = options.onConnect
  const onDisconnectRef = useRef(options.onDisconnect)
  onDisconnectRef.current = options.onDisconnect
  const onErrorRef = useRef(options.onError)
  onErrorRef.current = options.onError

  useEffect(() => {
    if (status !== 'authenticated' || !accessToken || !shouldConnect) return
    let cancelled = false
    let triggered = false
    let activeSocket: Socket | null = null
    let mintFailures = 0
    let loadHandler: (() => void) | null = null
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null
    let idleKind: 'idle' | 'timeout' | null = null
    let idleHandle: number | ReturnType<typeof setTimeout> | null = null
    const interactionEvents = ['pointerdown', 'keydown', 'touchstart', 'scroll'] as const

    async function connect(): Promise<void> {
      try {
        // No explicit `authorization` header: the API client's auth middleware
        // injects the impersonation bearer when active, otherwise the session
        // bearer — so the minted socket token always matches the REST identity.
        // socket.io-client loads on first connect, not with the page (P15).
        const [data, { io }] = await Promise.all([
          call(api.POST('/auth/socket-token', {})),
          import('socket.io-client'),
        ])
        if (cancelled) return
        mintFailures = 0

        const s = io(`${env.apiBaseUrl().replace(/\/api\/v1$/, '')}/${namespace}`, {
          auth: { token: data.token },
          transports: ['websocket'],
          reconnection: true,
        })
        activeSocket = s
        setSocket(s)
        registerHandlersRef.current?.(s)

        s.on('connect', () => {
          setConnected(true)
          onConnectRef.current?.(s)
        })
        s.on('disconnect', () => {
          setConnected(false)
          onDisconnectRef.current?.(s)
        })
        s.on('connect_error', (err: Error & { data?: { code?: string } }) => {
          if (err?.data?.code === 'TOKEN_EXPIRED') {
            s.disconnect()
            if (reconnectTimer.current) clearTimeout(reconnectTimer.current)
            reconnectTimer.current = setTimeout(() => void connect(), 500)
          }
          onErrorRef.current?.(err)
        })
      } catch (err) {
        // Mint failure — consumers fall back to polling (jobs/notifications) or
        // their own reconnecting state (scribe).
        onErrorRef.current?.(err as Error & { data?: { code?: string } })
        if (!cancelled) {
          mintFailures += 1
          reconnectTimer.current = setTimeout(() => void connect(), Math.min(1_000 * 2 ** mintFailures, 15_000))
        }
      }
    }

    const removeInteraction = () => {
      for (const ev of interactionEvents) {
        window.removeEventListener(ev, triggerNow)
      }
    }

    const triggerNow = () => {
      if (cancelled || triggered) return
      triggered = true
      removeInteraction()
      if (loadHandler) {
        window.removeEventListener('load', loadHandler)
        loadHandler = null
      }
      if (fallbackTimer !== null) {
        clearTimeout(fallbackTimer)
        fallbackTimer = null
      }
      if (idleHandle !== null) {
        if (idleKind === 'idle' && typeof window.cancelIdleCallback === 'function') {
          window.cancelIdleCallback(idleHandle as number)
        } else {
          clearTimeout(idleHandle as ReturnType<typeof setTimeout>)
        }
        idleHandle = null
        idleKind = null
      }
      void connect()
    }

    const scheduleConnect = () => {
      if (cancelled) return
      if (!defer) {
        void connect()
        return
      }
      if (typeof window.requestIdleCallback !== 'function') {
        idleKind = 'timeout'
        idleHandle = setTimeout(() => {
          idleKind = null
          idleHandle = null
          triggerNow()
        }, 0)
        return
      }
      for (const ev of interactionEvents) {
        window.addEventListener(ev, triggerNow, { once: true, passive: true })
      }
      const armQuietFallback = () => {
        if (cancelled || triggered) return
        fallbackTimer = setTimeout(() => {
          fallbackTimer = null
          if (cancelled || triggered) return
          idleKind = 'idle'
          idleHandle = window.requestIdleCallback(
            () => {
              idleKind = null
              idleHandle = null
              triggerNow()
            },
            { timeout: 2500 },
          )
        }, 5000)
      }
      if (document.readyState === 'complete') {
        armQuietFallback()
      } else {
        loadHandler = () => {
          loadHandler = null
          armQuietFallback()
        }
        window.addEventListener('load', loadHandler, { once: true })
      }
    }

    scheduleConnect()
    return () => {
      cancelled = true
      removeInteraction()
      if (loadHandler) window.removeEventListener('load', loadHandler)
      if (fallbackTimer !== null) clearTimeout(fallbackTimer)
      if (idleHandle !== null) {
        if (idleKind === 'idle' && typeof window.cancelIdleCallback === 'function') {
          window.cancelIdleCallback(idleHandle as number)
        } else {
          clearTimeout(idleHandle as ReturnType<typeof setTimeout>)
        }
      }
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current)
      activeSocket?.disconnect()
      setSocket(null)
      setConnected(false)
    }
  }, [status, accessToken, shouldConnect, defer, namespace, impersonationToken])

  return { socket, connected }
}
