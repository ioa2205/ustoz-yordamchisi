'use client'

import { Plus } from 'lucide-react'
import { Button } from '@app/ui'
import { useUiStore } from '@/stores/ui-store'

export function CommandPaletteFab({ seed }: { seed?: string }) {
  const setOpen = useUiStore((s) => s.setCommandPaletteOpen)
  return (
    <Button
      type="button"
      size="icon"
      onClick={() => setOpen(true, seed)}
      className="absolute -right-2 -bottom-2 size-9 rounded-full shadow-md"
      aria-label="Open command palette"
    >
      <Plus className="size-4" />
    </Button>
  )
}
