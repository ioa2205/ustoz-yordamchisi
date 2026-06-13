'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Loader2,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react'
import { AppButton, Button, Card, toast } from '@app/ui'
import {
  useConnectGoogleCalendar,
  useDisconnectGoogleCalendar,
  useGoogleCalendarStatus,
  useSyncGoogleCalendar,
} from '@/features/integrations/google-calendar-hooks'

/**
 * The Google Calendar management surface. Plainly shows the connection status,
 * the linked account and last-sync time, then the connect / sync / disconnect
 * actions. All data + mutation behavior is preserved from the original page.
 */
export function GoogleCalendarSettings() {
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
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit text-muted-foreground">
        <Link href="/settings/integrations">
          <ArrowLeft className="size-4" />
          {t('googleCalendar.back')}
        </Link>
      </Button>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-border p-6 sm:flex-row sm:items-center">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-secondary text-foreground">
            <CalendarDays className="size-6" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-lg font-medium tracking-[-0.01em]">
              {t('googleCalendar.title')}
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {t('googleCalendar.description')}
            </p>
          </div>
          {status.isLoading ? (
            <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" aria-hidden />
          ) : connected ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full bg-success/10 px-2.5 py-1 text-xs font-medium text-success sm:self-center">
              <CheckCircle2 className="size-3.5" aria-hidden />
              {t('googleCalendar.connected')}
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-muted-foreground sm:self-center">
              {t('googleCalendar.notConnected')}
            </span>
          )}
        </div>

        <div className="space-y-5 p-6">
          {connected ? (
            <dl className="grid gap-3 sm:grid-cols-2">
              {data?.integration?.externalId ? (
                <DetailRow label={t('googleCalendar.account')} value={data.integration.externalId} />
              ) : null}
              <DetailRow
                label={t('googleCalendar.lastSync')}
                value={
                  data?.integration?.lastSyncAt
                    ? new Date(data.integration.lastSyncAt).toLocaleString()
                    : t('googleCalendar.never')
                }
              />
            </dl>
          ) : null}

          {!configured ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning/5 p-3 text-sm text-foreground">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
              <span>{t('googleCalendar.notConfigured')}</span>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2">
            {connected ? (
              <>
                <AppButton
                  onClick={() =>
                    sync.mutate(undefined, {
                      onSuccess: () => toast.success(t('googleCalendar.syncQueued')),
                    })
                  }
                  disabled={sync.isPending}
                  iconStart={
                    sync.isPending ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden />
                    ) : (
                      <RefreshCw className="size-4" aria-hidden />
                    )
                  }
                >
                  {t('googleCalendar.syncNow')}
                </AppButton>
                <Button
                  variant="outline"
                  onClick={() => disconnect.mutate()}
                  disabled={disconnect.isPending}
                >
                  {t('googleCalendar.disconnect')}
                </Button>
              </>
            ) : (
              <AppButton
                onClick={() => connect.mutate()}
                disabled={connect.isPending || !configured}
                iconStart={
                  connect.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : undefined
                }
              >
                {t('googleCalendar.connect')}
              </AppButton>
            )}
          </div>
        </div>
      </Card>
    </div>
  )
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-secondary/30 px-3 py-2.5">
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 truncate text-sm font-medium">{value}</dd>
    </div>
  )
}
