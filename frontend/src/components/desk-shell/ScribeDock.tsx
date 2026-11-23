'use client'

import { ClassScribeWidget } from '@/features/scribe/ClassScribeWidget'
import { useScribeStore } from '@/features/scribe/scribe-store'
import { LegacyIsland } from './legacy/LegacyFrame'

/**
 * The floating recorder. It renders nothing while the scribe is idle, so the
 * old `.ua` root (and the old root bridge, P-1) only exists while recording.
 */
export function ScribeDock() {
  const phase = useScribeStore((state) => state.phase)
  if (phase === 'idle') return null
  return (
    <LegacyIsland>
      <ClassScribeWidget />
    </LegacyIsland>
  )
}
