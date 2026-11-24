'use client'

import { create } from 'zustand'
import { targetKey, type AssistantTarget } from './assistant-context'

export interface AssistantTargetHandlers {
  onApplied?: ((fields: Record<string, unknown>) => void) | undefined
  snapshot?: (() => Record<string, unknown>) | undefined
}

interface AssistantState {
  open: boolean
  seed: string
  target: AssistantTarget | null
  handlers: AssistantTargetHandlers | null
  setOpen: (open: boolean, seed?: string) => void
  clearSeed: () => void
  setTarget: (target: AssistantTarget | null, handlers?: AssistantTargetHandlers) => void
  clearTarget: (key: string) => void
}

export const useAssistantStore = create<AssistantState>()((set) => ({
  open: false,
  seed: '',
  target: null,
  handlers: null,
  setOpen: (open, seed) =>
    set((state) => ({
      open,
      seed: open ? (seed !== undefined ? seed : state.seed) : '',
    })),
  clearSeed: () => set({ seed: '' }),
  setTarget: (target, handlers) =>
    set({
      target,
      handlers: target ? (handlers ?? null) : null,
    }),
  clearTarget: (key) =>
    set((state) => {
      if (!state.target || targetKey(state.target) !== key) return state
      return { target: null, handlers: null }
    }),
}))
