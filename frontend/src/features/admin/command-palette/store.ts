'use client'

import { create } from 'zustand'

interface AdminCommandState {
  open: boolean
  setOpen: (open: boolean) => void
  toggle: () => void
}

/** Open state for the admin command palette (separate from the public ⌘K palette). */
export const useAdminCommandStore = create<AdminCommandState>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
  toggle: () => set((s) => ({ open: !s.open })),
}))
