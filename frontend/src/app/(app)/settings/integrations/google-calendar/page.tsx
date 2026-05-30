'use client'

import { Suspense, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ArrowLeft, CalendarDays, CheckCircle2, Loader2, RefreshCw } from 'lucide-react'
import { Badge, Button, toast } from '@app/ui'
import { SettingsCard, SettingsPageShell } from '@/components/settings/SettingsCard'
import {
  useConnectGoogleCalendar,
  useDisconnectGoogleCalendar,
  useGoogleCalendarStatus,
  useSyncGoogleCalendar,
} from '@/features/integrations/google-calendar-hooks'

export const dynamic = 'force-dynamic'

export default function GoogleCalendarSettingsPage() {
  return (
    <Suspense fallback={null}>
      <GoogleCalendarSettings />
    </Suspense>
  )
}

function GoogleCalendarSettings() {
  const t = useTranslations('settings')
  const router = useRouter()
  const params = useSearchParams()

  const status = useGoogleCalendarStatus()
  const connect = useConnectGoogleCalendar()
  const disconnect = useDisconnectGoogleCalendar()
  const sync = useSyncGoogleCalendar()

  // Surface the OAuth-callback result, then strip the query params.
  const handledRef = useRef(false)
  useEffect(() => {
    if (handledRef.current) return
    const result = params.get('status')
    if (!result) return
    handledRef.current = true
    if (result === 'connected') {
      toast.success(t('googleCalendar.connectedToast'))
      void status.refetch()
    } else if (result === 'error') {
      toast.error(`${t('googleCalendar.errorToast')} (${params.get('code') ?? 'UNKNOWN'})`)
    }
    router.replace('/settings/integrations/google-calendar')
  }, [params, router, status, t])

  const data = status.data
  const connected = Boolean(data?.connected)
  const configured = data?.configured ?? true

  return (
    <SettingsPageShell title={t('integrationsTitle')} description={t('integrationsDescription')}>
      <Button asChild variant="ghost" size="sm" className="mb-2 w-fit">
        <Link href="/settings/integrations">
          <ArrowLeft className="mr-1 size-4" />
          {t('googleCalendar.back')}
        </Link>
      </Button>

      <SettingsCard title={t('googleCalendar.title')} description={t('googleCalendar.description')}>
        <div className="flex items-start gap-4">
          <div className="flex size-12 items-center justify-center rounded-lg bg-muted">
            <CalendarDays className="size-6" />
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {connected ? (
                <Badge variant="default" className="gap-1">
                  <CheckCircle2 className="size-3" />
                  {t('googleCalendar.connected')}
                </Badge>
              ) : (
                <Badge variant="secondary">{t('googleCalendar.notConnected')}</Badge>
              )}
              {status.isLoading ? <Loader2 className="size-4 animate-spin text-muted-foreground" /> : null}
            </div>

            {connected ? (
              <dl className="space-y-1 text-sm">
                {data?.integration?.externalId ? (
                  <div className="flex gap-2">
                    <dt className="text-muted-foreground">{t('googleCalendar.account')}:</dt>
                    <dd className="font-medium">{data.integration.externalId}</dd>
                  </div>
                ) : null}
                <div className="flex gap-2">
                  <dt className="text-muted-foreground">{t('googleCalendar.lastSync')}:</dt>
                  <dd className="font-medium">
                    {data?.integration?.lastSyncAt
                      ? new Date(data.integration.lastSyncAt).toLocaleString()
                      : t('googleCalendar.never')}
                  </dd>
                </div>
              </dl>
            ) : null}

            {!configured ? (
              <p className="text-sm text-warning">{t('googleCalendar.notConfigured')}</p>
            ) : null}

            <div className="flex flex-wrap gap-2 pt-1">
              {connected ? (
                <>
                  <Button
                    size="sm"
                    onClick={() =>
                      sync.mutate(undefined, {
                        onSuccess: () => toast.success(t('googleCalendar.syncQueued')),
                      })
                    }
                    disabled={sync.isPending}
                  >
                    {sync.isPending ? (
                      <Loader2 className="mr-1 size-4 animate-spin" />
                    ) : (
                      <RefreshCw className="mr-1 size-4" />
                    )}
                    {t('googleCalendar.syncNow')}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => disconnect.mutate()}
                    disabled={disconnect.isPending}
                  >
                    {t('googleCalendar.disconnect')}
                  </Button>
                </>
              ) : (
                <Button
                  size="sm"
                  onClick={() => connect.mutate()}
                  disabled={connect.isPending || !configured}
                >
                  {connect.isPending ? <Loader2 className="mr-1 size-4 animate-spin" /> : null}
                  {t('googleCalendar.connect')}
                </Button>
              )}
            </div>
          </div>
        </div>
      </SettingsCard>
    </SettingsPageShell>
  )
}
