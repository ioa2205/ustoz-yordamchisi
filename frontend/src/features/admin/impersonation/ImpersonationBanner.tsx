'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { ShieldAlert, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@app/ui'
import { qk } from '@/lib/query/keys'
import { useImpersonation, useImpersonationContext } from './use-impersonation'

function diffMinutes(fromIso: string, toMs: number): number {
  return Math.max(0, Math.round((toMs - new Date(fromIso).getTime()) / 60_000))
}

function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

/**
 * Full-width, persistent impersonation banner. Mounted at the ROOT layout so it
 * appears on every page — including the public app — while an admin acts as a
 * user. Source of truth is the in-memory impersonation context (the tab's
 * active token). The countdown ticks each second and escalates colour as the
 * session nears expiry. Honours `prefers-reduced-motion` (no pulse animation).
 */
export function ImpersonationBanner() {
  const ctx = useImpersonationContext()
  const { end } = useImpersonation()
  const t = useTranslations('admin')
  const router = useRouter()
  const qc = useQueryClient()
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!ctx) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [ctx])

  // When impersonation ends — manually, or because the token expired while the
  // tab stayed open (the store auto-clears it) — re-gate to the admin's own
  // identity and leave the now-inaccessible target view.
  const wasActive = useRef(false)
  useEffect(() => {
    if (ctx) {
      wasActive.current = true
      return
    }
    if (!wasActive.current) return
    wasActive.current = false
    void qc.invalidateQueries({ queryKey: qk.admin.whoami() })
    void qc.invalidateQueries({ queryKey: qk.admin.impersonation.active() })
    router.replace('/admin/overview')
  }, [ctx, qc, router])

  if (!ctx) return null

  const expiresMs = new Date(ctx.expiresAt).getTime()
  const remainingMs = expiresMs - now
  const remainingMin = remainingMs / 60_000

  // Loud, unmistakable warning treatment using semantic tokens (NOT the coral
  // AI accent). Escalates as the session nears expiry: danger → caution amber
  // < 5 min → danger with an inset urgency ring < 1 min.
  const tone =
    remainingMin < 1
      ? 'bg-destructive text-destructive-foreground ring-2 ring-inset ring-destructive-foreground/50'
      : remainingMin < 5
        ? 'bg-warning text-warning-foreground'
        : 'bg-destructive text-destructive-foreground'

  return (
    <div
      role="alert"
      aria-live="polite"
      className={`flex w-full flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm font-medium ${tone}`}
    >
      <div className="flex items-center gap-2">
        <ShieldAlert className="size-4 shrink-0 motion-safe:animate-pulse" aria-hidden />
        <span>
          {t('impersonation.banner', {
            name: ctx.target.fullName,
            email: ctx.target.email,
          })}{' '}
          <span className="opacity-90">
            {t('impersonation.startedAgo', { minutes: diffMinutes(ctx.startedAt, now) })}
          </span>{' '}
          <span className="font-semibold underline underline-offset-2">
            {t('impersonation.remaining', { time: formatRemaining(remainingMs) })}
          </span>
        </span>
      </div>
      <Button
        size="sm"
        variant="outline"
        className="border-current/40 bg-transparent text-current hover:bg-current/15 hover:text-current"
        onClick={() => end.mutate()}
        disabled={end.isPending}
      >
        <X className="mr-1 size-4" aria-hidden />
        {t('impersonation.end')}
      </Button>
    </div>
  )
}
