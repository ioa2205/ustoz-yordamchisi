'use client'

import { useState } from 'react'
import { toast } from '@app/ui'
import { TodayContent } from '@/surfaces/today/TodayContent'
import { todayFixtureProps, type TodayPreviewState } from '@/surfaces/today/fixtures'

export function TodayPreview({ state }: { state: TodayPreviewState }) {
  const [favs, setFavs] = useState<Record<string, boolean>>({})
  const base = todayFixtureProps(state)

  const draftsItems = base.drafts.items.map((item) => ({
    ...item,
    isFavorite: favs[item.id] ?? item.isFavorite,
  }))

  return (
    <TodayContent
      {...base}
      drafts={{ ...base.drafts, items: draftsItems }}
      onAsk={(text) => {
        toast.info(text ? `Create: ${text}` : 'Open Create hub')
      }}
      onToggleFavorite={(item) => {
        setFavs((prev) => ({ ...prev, [item.id]: !(prev[item.id] ?? item.isFavorite) }))
      }}
    />
  )
}
