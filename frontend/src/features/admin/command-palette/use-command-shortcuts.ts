'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAdminCommandStore } from './store'

/** True when focus is in a field where single-letter shortcuts must not fire. */
function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  const tag = el.tagName
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    el.isContentEditable
  )
}

/**
 * Global admin keyboard shortcuts, registered once at shell mount:
 *   - ⌘K / Ctrl+K → toggle the command palette
 *   - u / a / f / o → jump to Users / Audit / Flags / Overview
 *   - ? → open the palette (acts as help entry point)
 * Single-letter shortcuts are ignored while typing or when a modifier is held.
 */
export function useCommandShortcuts() {
  const router = useRouter()
  const toggle = useAdminCommandStore((s) => s.toggle)
  const setOpen = useAdminCommandStore((s) => s.setOpen)

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        toggle()
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (isTypingTarget(e.target)) return

      switch (e.key) {
        case 'u':
          router.push('/admin/users')
          break
        case 'a':
          router.push('/admin/audit')
          break
        case 'f':
          router.push('/admin/flags')
          break
        case 'o':
          router.push('/admin/overview')
          break
        case '?':
          setOpen(true)
          break
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [router, toggle, setOpen])
}
