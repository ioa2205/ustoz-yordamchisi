'use client'

import { useTranslations } from 'next-intl'

/**
 * A small "auto-refreshing" indicator for the ops status dashboards, whose
 * queries poll on an interval (15s) — so the counts on screen are live. The dot
 * pulses (reduced-motion safe).
 */
export function LivePill() {
  const t = useTranslations('admin')
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground">
      <span
        className="size-1.5 animate-pulse rounded-full bg-success motion-reduce:animate-none"
        aria-hidden
      />
      {t('ops.autoRefresh')}
    </span>
  )
}
