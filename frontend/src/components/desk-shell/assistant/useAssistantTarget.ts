'use client'

import { useEffect, useMemo, useRef } from 'react'
import { targetKey, type AssistantTarget } from './assistant-context'
import { useAssistantStore, type AssistantTargetHandlers } from './assistant-store'

/**
 * Registers the active page's target (lesson draft or live recap transcript)
 * with the universal assistant drawer, and clears it on unmount or when the
 * target changes. Handlers stay in a ref so inline callbacks never re-register.
 */
export function useAssistantTarget(
  target: AssistantTarget | null,
  handlers?: AssistantTargetHandlers,
): void {
  const setTarget = useAssistantStore((state) => state.setTarget)
  const clearTarget = useAssistantStore((state) => state.clearTarget)

  const handlersRef = useRef<AssistantTargetHandlers | undefined>(handlers)
  handlersRef.current = handlers

  const stableHandlers = useMemo<AssistantTargetHandlers>(
    () => ({
      onApplied: (fields) => handlersRef.current?.onApplied?.(fields),
      snapshot: () => handlersRef.current?.snapshot?.() ?? {},
    }),
    [],
  )

  const key = target ? targetKey(target) : null
  const kind = target?.kind ?? null
  const id = target ? (target.kind === 'lesson' ? target.id : target.sessionId) : null
  const title = target?.title ?? null
  const body = target ? (target.kind === 'lesson' ? target.text : target.transcript) : null

  useEffect(() => {
    if (!key || !kind || !id || title === null || body === null) return
    const next: AssistantTarget =
      kind === 'lesson'
        ? { kind: 'lesson', id, title, text: body }
        : { kind: 'recap', sessionId: id, title, transcript: body }
    setTarget(next, stableHandlers)
  }, [key, kind, id, title, body, setTarget, stableHandlers])

  useEffect(() => {
    if (!key) return
    return () => {
      clearTarget(key)
    }
  }, [key, clearTarget])
}
