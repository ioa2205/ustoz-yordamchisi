'use client'

import { createContext, useContext, useEffect, useState, type ComponentType, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { isFocusPath } from '@/lib/routes'
import { useScribeStore } from './scribe-store'
import type { ScribeController } from './useScribeController'

type RuntimeComponent = ComponentType<{ onChange: (controller: ScribeController | null) => void }>

let cachedRuntime: RuntimeComponent | null = null
let pendingRuntime: Promise<RuntimeComponent> | null = null

function loadScribeRuntime(): Promise<RuntimeComponent> {
  if (cachedRuntime) return Promise.resolve(cachedRuntime)
  pendingRuntime ??= import('./ScribeRuntime').then((mod) => {
    cachedRuntime = mod.ScribeRuntime
    return mod.ScribeRuntime
  })
  return pendingRuntime
}

const ScribeContext = createContext<ScribeController | null>(null)

/**
 * Provides the single ClassScribe controller once a recording starts or `/app/live`
 * opens. Idle pages keep `{children}` mounted in place without pulling audio
 * capture, socket, or markdown code into the startup bundle.
 */
export function ScribeProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? ''
  const phase = useScribeStore((s) => s.phase)
  const active = phase !== 'idle' || isFocusPath(pathname)
  const [controller, setController] = useState<ScribeController | null>(null)
  const [RuntimeImpl, setRuntimeImpl] = useState<RuntimeComponent | null>(() => cachedRuntime)

  useEffect(() => {
    if (!active || RuntimeImpl) return
    let cancelled = false
    void loadScribeRuntime().then((Comp) => {
      if (!cancelled) setRuntimeImpl(() => Comp)
    })
    return () => {
      cancelled = true
    }
  }, [active, RuntimeImpl])

  return (
    <ScribeContext.Provider value={controller}>
      {children}
      {active && RuntimeImpl ? <RuntimeImpl onChange={setController} /> : null}
    </ScribeContext.Provider>
  )
}

export function useScribeOptional(): ScribeController | null {
  return useContext(ScribeContext)
}

export function useScribe(): ScribeController {
  const value = useContext(ScribeContext)
  if (!value) throw new Error('useScribe must be used within a ScribeProvider')
  return value
}
