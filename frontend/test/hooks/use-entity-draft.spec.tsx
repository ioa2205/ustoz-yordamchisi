/**
 * Unit tests for `useEntityDraft` — the seed-once working-copy hook behind the
 * inline editors (lessons/quizzes/resources/presentations).
 *
 * The behaviour that matters: the draft is seeded from server `data` exactly
 * once per entity id, and a later `data` change (a background refetch fired by
 * committing a field) must NOT clobber edits the user has since made. This is
 * the regression guard for the silent edit-loss bug.
 *
 * No DB, no network — jsdom only.
 */
import { act, renderHook } from '@testing-library/react'

import { useEntityDraft } from '@/features/_shared/useEntityDraft'

interface Doc {
  title?: string
  body?: string
}

describe('useEntityDraft', () => {
  it('seeds the draft from server data on first load', () => {
    const { result } = renderHook(
      ({ data, id }) => useEntityDraft<Doc>(data, id),
      { initialProps: { data: { title: 'Server', body: 'B' } as Doc | undefined, id: 'a' } },
    )
    expect(result.current.draft).toEqual({ title: 'Server', body: 'B' })
  })

  it('seeds once data arrives after an initial undefined (loading) render', () => {
    const { result, rerender } = renderHook(
      ({ data, id }) => useEntityDraft<Doc>(data, id),
      { initialProps: { data: undefined as Doc | undefined, id: 'a' } },
    )
    expect(result.current.draft).toEqual({})
    rerender({ data: { title: 'Loaded' }, id: 'a' })
    expect(result.current.draft).toEqual({ title: 'Loaded' })
  })

  it('does NOT re-seed (clobber) when a refetch returns new data for the same id', () => {
    const { result, rerender } = renderHook(
      ({ data, id }) => useEntityDraft<Doc>(data, id),
      { initialProps: { data: { title: 'Server', body: 'old' } as Doc | undefined, id: 'a' } },
    )

    // User edits a field locally (not yet reflected in server data).
    act(() => result.current.setDraft((d) => ({ ...d, body: 'user typing…' })))
    expect(result.current.draft.body).toBe('user typing…')

    // A background refetch lands with the server's stale `body`. The draft must
    // keep the in-progress edit rather than reverting to the server value.
    rerender({ data: { title: 'Server', body: 'old' }, id: 'a' })
    expect(result.current.draft.body).toBe('user typing…')
  })

  it('re-seeds when the entity id changes (navigating to a different entity)', () => {
    const { result, rerender } = renderHook(
      ({ data, id }) => useEntityDraft<Doc>(data, id),
      { initialProps: { data: { title: 'First' } as Doc | undefined, id: 'a' } },
    )
    act(() => result.current.setDraft({ title: 'edited first' }))
    expect(result.current.draft.title).toBe('edited first')

    rerender({ data: { title: 'Second' }, id: 'b' })
    expect(result.current.draft).toEqual({ title: 'Second' })
  })

  it('mergeDraft merges an external patch (e.g. applied AI refinement) into the draft', () => {
    const { result } = renderHook(
      ({ data, id }) => useEntityDraft<Doc>(data, id),
      { initialProps: { data: { title: 'Orig', body: 'keep' } as Doc | undefined, id: 'a' } },
    )
    act(() => result.current.mergeDraft({ title: 'Refined' }))
    expect(result.current.draft).toEqual({ title: 'Refined', body: 'keep' })
  })
})
