'use client'

import { useEffect, useRef, type RefObject } from 'react'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * What every full-screen sheet in the shell needs while it is open: the page
 * behind stops scrolling, focus moves in and can't Tab out, and Escape closes
 * it. `ignoreEscape` lets a sheet leave Escape to a menu open inside it.
 *
 * Runs once per opening; the callbacks are read fresh on every key press, so
 * callers can pass inline functions.
 */
export function useModalSheet(
  panel: RefObject<HTMLElement | null>,
  onClose: () => void,
  options: {
    initialFocus?: RefObject<HTMLElement | null> | undefined
    ignoreEscape?: (() => boolean) | undefined
  } = {},
): void {
  const latest = useRef({ onClose, ignoreEscape: options.ignoreEscape })
  useEffect(() => {
    latest.current = { onClose, ignoreEscape: options.ignoreEscape }
  })
  const initialFocus = options.initialFocus

  useEffect(() => {
    const node = panel.current
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ;(initialFocus?.current ?? node)?.focus()

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (latest.current.ignoreEscape?.()) return
        latest.current.onClose()
        return
      }
      if (event.key !== 'Tab' || !node) return
      const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE))
      const first = items[0]
      const last = items[items.length - 1]
      if (!first || !last) return
      if (event.shiftKey && (document.activeElement === first || document.activeElement === node)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKey)
    }
  }, [panel, initialFocus])
}
