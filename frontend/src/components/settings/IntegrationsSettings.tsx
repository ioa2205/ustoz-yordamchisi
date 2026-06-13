'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { CalendarDays, CheckCircle2, Loader2, School } from 'lucide-react'
import { Button, cn } from '@app/ui'
import { SettingsCard } from '@/components/settings/SettingsCard'
import { useGoogleCalendarStatus } from '@/features/integrations/google-calendar-hooks'

/** Integrations list. Google Calendar shows its live connection status inline so
 *  the teacher can see at a glance whether the sync is on, then manage it. */
export function IntegrationsSettings() {
  const t = useTranslations('settings')
  const status = useGoogleCalendarStatus()
  const connected = Boolean(status.data?.connected)

  return (
    <SettingsCard>
      <ul className="divide-y divide-border">
        <IntegrationRow
          icon={<CalendarDays className="size-5" aria-hidden />}
          name={t('googleCalendar.title')}
          description={t('googleCalendar.description')}
          status={
            status.isLoading ? (
              <StatusPill tone="muted">
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
                {t('googleCalendar.connected')}
              </StatusPill>
            ) : connected ? (
              <StatusPill tone="success">
                <CheckCircle2 className="size-3.5" aria-hidden />
                {t('googleCalendar.connected')}
              </StatusPill>
            ) : (
              <StatusPill tone="muted">{t('googleCalendar.notConnected')}</StatusPill>
            )
          }
          action={
            <Button asChild variant="outline">
              <Link href="/settings/integrations/google-calendar">{t('manage')}</Link>
            </Button>
          }
        />
        <IntegrationRow
          icon={<School className="size-5" aria-hidden />}
          name={t('emaktab')}
          description={t('emaktabDesc')}
          status={<StatusPill tone="muted">{t('comingSoon')}</StatusPill>}
          action={
            <Button variant="outline" disabled>
              {t('connect')}
            </Button>
          }
        />
      </ul>
    </SettingsCard>
  )
}

function IntegrationRow({
  icon,
  name,
  description,
  status,
  action,
}: {
  icon: ReactNode
  name: string
  description: string
  status: ReactNode
  action: ReactNode
}) {
  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-muted-foreground">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium">{name}</p>
          {status}
        </div>
        <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{description}</p>
      </div>
      <div className="shrink-0">{action}</div>
    </li>
  )
}

function StatusPill({
  tone,
  children,
}: {
  tone: 'success' | 'muted'
  children: ReactNode
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium',
        tone === 'success'
          ? 'bg-success/10 text-success'
          : 'bg-secondary text-muted-foreground',
      )}
    >
      {children}
    </span>
  )
}
