'use client'

import { useEffect, useState } from 'react'
import { Check, CloudOff, Loader2 } from 'lucide-react'

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'failed'

/**
 * A quiet chip beside an editor's title: "Saqlanmoqda…" while a change is
 * on its way, "Saqlandi" once it lands (for a few seconds), "Saqlanmadi" if
 * it failed. Announced politely, so a screen reader hears the outcome.
 */
export function SaveState({
  status,
  labels,
}: {
  status: SaveStatus
  labels: { saving: string; saved: string; failed: string }
}) {
  const [shown, setShown] = useState<SaveStatus>(status)

  useEffect(() => {
    setShown(status)
    if (status !== 'saved') return
    const timer = window.setTimeout(() => setShown('idle'), 4000)
    return () => window.clearTimeout(timer)
  }, [status])

  return (
    <span role="status" aria-live="polite" className="ua-savestate">
      {shown === 'saving' ? (
        <span className="ua-chip">
          <Loader2 size={14} className="ua-spin" aria-hidden="true" />
          {labels.saving}
        </span>
      ) : shown === 'saved' ? (
        <span className="ua-chip" data-tone="ok">
          <Check size={14} aria-hidden="true" />
          {labels.saved}
        </span>
      ) : shown === 'failed' ? (
        <span className="ua-chip" data-tone="danger">
          <CloudOff size={14} aria-hidden="true" />
          {labels.failed}
        </span>
      ) : null}
    </span>
  )
}
