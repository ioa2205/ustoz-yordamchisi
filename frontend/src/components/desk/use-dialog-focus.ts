'use client'

import { useRef } from 'react'

/** Controlled overlays have no Radix Trigger to restore focus to. */
export function useDialogFocus(
  onOpen?: (event: Event) => void,
  onClose?: (event: Event) => void,
) {
  const trigger = useRef<HTMLElement | null>(null)

  return {
    onOpenAutoFocus(event: Event) {
      const active = document.activeElement
      trigger.current = active instanceof HTMLElement && active !== document.body ? active : null
      onOpen?.(event)
    },
    onCloseAutoFocus(event: Event) {
      const previous = trigger.current
      trigger.current = null
      if (onClose) {
        onClose(event)
      } else if (
        previous?.isConnected && previous.getClientRects().length > 0 &&
        !document.activeElement?.closest('[role="dialog"]')
      ) {
        event.preventDefault()
        previous.focus()
      }
    },
  }
}
