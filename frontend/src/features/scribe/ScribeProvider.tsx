'use client'

import { createContext, useContext, type ReactNode } from 'react'
import { useScribeController, type ScribeController } from './useScribeController'

const ScribeContext = createContext<ScribeController | null>(null)

/**
 * Instantiates the one-and-only {@link useScribeController} and shares it via
 * context so the floating widget and the LiveClassMode page drive the same
 * session. Mounted once in the app shell.
 */
export function ScribeProvider({ children }: { children: ReactNode }) {
  const controller = useScribeController()
  return <ScribeContext.Provider value={controller}>{children}</ScribeContext.Provider>
}

export function useScribe(): ScribeController {
  const value = useContext(ScribeContext)
  if (!value) throw new Error('useScribe must be used within a ScribeProvider')
  return value
}
