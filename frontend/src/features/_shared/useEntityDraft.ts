'use client'

import { useEffect, useRef, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'

/**
 * Local working copy for an inline editor backed by a TanStack Query detail.
 *
 * The inline editors (lessons/quizzes/resources/presentations) commit each
 * field to the server on blur/change. Those PATCH mutations invalidate the
 * detail query, so a background refetch lands shortly after every edit. The
 * previous implementation re-seeded the draft on *every* `data` change
 * (`useEffect(() => setDraft(entity), [data])`), which clobbered whatever the
 * user had since typed into another field — silent edit loss, and the source of
 * the four `react-hooks/exhaustive-deps` warnings.
 *
 * This hook seeds the draft from server `data` exactly once per entity `id`
 * (i.e. on first load, or when navigating to a different entity) and then never
 * auto-overwrites it. The draft is the source of truth for the editing session;
 * field edits flow to the server, not the other way around.
 *
 * Genuine server-side rewrites that the user *does* want reflected (e.g. an AI
 * "refine" result) are pulled in explicitly via the returned `mergeDraft`,
 * rather than by reacting to cache changes.
 */
export function useEntityDraft<T extends object>(
  data: T | undefined,
  id: string,
): {
  draft: T
  setDraft: Dispatch<SetStateAction<T>>
  /** Merge an external patch (e.g. an applied AI refinement) into the draft. */
  mergeDraft: (patch: Partial<T>) => void
} {
  const [draft, setDraft] = useState<T>(() => (data ?? {}) as T)
  const seededFor = useRef<string | null>(null)

  useEffect(() => {
    if (data && seededFor.current !== id) {
      setDraft(data)
      seededFor.current = id
    }
  }, [data, id])

  const mergeDraft = (patch: Partial<T>) =>
    setDraft((prev) => ({ ...prev, ...patch }))

  return { draft, setDraft, mergeDraft }
}
