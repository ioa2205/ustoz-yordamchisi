'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { getSession, useSession } from 'next-auth/react'
import { env } from '../env'

const BrowserActivity = createContext(true)

/** Read the backend setting at runtime; rollback needs no frontend rebuild or login. */
export function BrowserActivityProvider({ children }: { children: ReactNode }) {
  const { status } = useSession()
  const [enabled, setEnabled] = useState(false)
  const [heartbeatMs, setHeartbeatMs] = useState(30_000)
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    let mounted = true
    const controller = new AbortController()
    let retry: ReturnType<typeof setTimeout> | undefined
    let loading = false
    const load = async () => {
      if (loading || document.visibilityState === 'hidden') return
      loading = true
      clearTimeout(retry)
      try {
        const response = await fetch(`${env.apiBaseUrl()}/runtime/config`, {
          cache: 'no-store',
          signal: controller.signal,
        })
        // A code rollback to a backend predating this endpoint is disabled mode.
        if (response.status === 404) {
          if (mounted) setEnabled(false)
          return
        }
        if (!response.ok) throw new Error('runtime_config_unavailable')
        const config = (await response.json()) as {
          idleModeEnabled?: boolean
          idleTimeoutMs?: number
        }
        if (mounted) {
          setEnabled(config.idleModeEnabled === true)
          if (typeof config.idleTimeoutMs === 'number')
            setHeartbeatMs(Math.min(30_000, Math.max(1_000, config.idleTimeoutMs / 3)))
        }
      } catch {
        if (mounted) retry = setTimeout(() => void load(), 5_000)
      } finally {
        loading = false
      }
    }
    const onReturn = () => {
      void load()
    }
    void load()
    document.addEventListener('visibilitychange', onReturn)
    window.addEventListener('pageshow', onReturn)
    return () => {
      mounted = false
      clearTimeout(retry)
      controller.abort()
      document.removeEventListener('visibilitychange', onReturn)
      window.removeEventListener('pageshow', onReturn)
    }
  }, [])

  useEffect(() => {
    const update = () => setVisible(document.visibilityState !== 'hidden')
    const leave = () => setVisible(false)
    update()
    document.addEventListener('visibilitychange', update)
    window.addEventListener('pageshow', update)
    window.addEventListener('pagehide', leave)
    return () => {
      document.removeEventListener('visibilitychange', update)
      window.removeEventListener('pageshow', update)
      window.removeEventListener('pagehide', leave)
    }
  }, [])

  useEffect(() => {
    if (!enabled || !visible || status !== 'authenticated') return
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const controller = new AbortController()
    const heartbeat = async () => {
      try {
        // Read Auth.js on return, including already signed-in sessions.
        const session = await getSession()
        if (stopped || !session?.accessToken || session.error) return
        await fetch(`${env.apiBaseUrl()}/runtime/activity`, {
          method: 'POST',
          headers: { authorization: `Bearer ${session.accessToken}` },
          signal: controller.signal,
          cache: 'no-store',
        })
      } catch {
        // A cold edge or network failure must never sign the user out.
      } finally {
        if (!stopped) timer = setTimeout(() => void heartbeat(), heartbeatMs)
      }
    }
    void heartbeat()
    return () => {
      stopped = true
      clearTimeout(timer)
      controller.abort()
    }
  }, [enabled, visible, status, heartbeatMs])

  return <BrowserActivity.Provider value={!enabled || visible}>{children}</BrowserActivity.Provider>
}

export function useBrowserActivity(): boolean {
  return useContext(BrowserActivity)
}
