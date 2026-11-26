'use client'

import { useEffect, useState } from 'react'
import { Hub, type HubMode } from './Hub'
import { useSearchResults } from './useSearchResults'

export interface ConnectedHubProps {
  open: boolean
  mode: HubMode
  seed: string
  onOpenChange: (open: boolean) => void
  onAskAssistant: (query: string) => void
}

export function ConnectedHub({
  open,
  mode,
  seed,
  onOpenChange,
  onAskAssistant,
}: ConnectedHubProps) {
  const [query, setQuery] = useState(seed)
  const results = useSearchResults(query, open)

  useEffect(() => {
    if (open) setQuery(seed)
  }, [open, seed])

  return (
    <Hub
      open={open}
      mode={mode}
      query={query}
      results={results}
      onQueryChange={setQuery}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setQuery('')
        onOpenChange(nextOpen)
      }}
      onAskAssistant={onAskAssistant}
    />
  )
}
