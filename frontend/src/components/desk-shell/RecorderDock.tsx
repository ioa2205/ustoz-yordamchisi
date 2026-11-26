'use client'

import { useEffect, useState, type ComponentType } from 'react'
import { useScribeStore } from '@/features/scribe/scribe-store'

let cachedDock: ComponentType | null = null
let pendingDock: Promise<ComponentType> | null = null

function loadConnectedDock(): Promise<ComponentType> {
  if (cachedDock) return Promise.resolve(cachedDock)
  pendingDock ??= import('./RecorderDockActive').then((mod) => {
    cachedDock = mod.ConnectedDock
    return mod.ConnectedDock
  })
  return pendingDock
}

/**
 * The floating recorder, mounted once in the shell. It renders nothing while
 * the scribe is idle, so idle pages do not load the dialog, markdown, or live CSS.
 */
export function RecorderDock() {
  const phase = useScribeStore((s) => s.phase)
  const active = phase !== 'idle'
  const [DockImpl, setDockImpl] = useState<ComponentType | null>(() => cachedDock)

  useEffect(() => {
    if (!active || DockImpl) return
    let cancelled = false
    void loadConnectedDock().then((Comp) => {
      if (!cancelled) setDockImpl(() => Comp)
    })
    return () => {
      cancelled = true
    }
  }, [active, DockImpl])

  if (!active || !DockImpl) return null
  return <DockImpl />
}
