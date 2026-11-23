'use client'

import { useEffect, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ArrowLeft, CalendarDays, CheckCircle2, RefreshCw, TriangleAlert } from 'lucide-react'
import { toast } from '@app/ui'
import { Button, LinkButton, Note, Pill, Plate, useConfirm } from '@/components/ua'
import {
  useConnectGoogleCalendar,
  useDisconnectGoogleCalendar,
  useGoogleCalendarStatus,
  useSyncGoogleCalendar,
} from '@/features/integrations/google-calendar-hooks'
import { useWhen } from '@/lib/use-when'
import { routes } from '@/lib/routes'

/**
 * Google Calendar: whether it is connected, to which account, when it last
 * synced, and the one or two things to do about it.
 */
export function GoogleCalendarSettings() {
  const t = useTranslations('settings.googleCalendar')
  const common = useTranslations('common')
  const router = useRouter()
  const params = useSearchParams()
  const when = useWhen()
  const confirm = useConfirm()

  const status = useGoogleCalendarStatus()
  const connect = useConnectGoogleCalendar()
  const disconnect = useDisconnectGoogleCalendar()
  const sync = useSyncGoogleCalendar()

  // The OAuth callback lands here with ?status=…: say how it went, then tidy the URL.
  const handledRef = useRef(false)
  useEffect(() => {
    if (handledRef.current) return
    const result = params.get('status')
    if (!result) return
    handledRef.current = true
    if (result === 'connected') {
      toast.success(t('connectedToast'))
      void status.refetch()
    } else if (result === 'error') {
      const code = params.get('code')
      toast.error(t('errorToast'), code ? { description: common('errors.reference', { id: code }) } : undefined)
    }
    router.replace(routes.googleCalendar())
  }, [params, router, status, t, common])

  const data = status.data
  const connected = Boolean(data?.connected)
  const configured = data?.configured ?? true

  async function onDisconnect() {
    const ok = await confirm({
      title: t('disconnectTitle'),
      body: t('disconnectBody'),
      confirmLabel: t('disconnect'),
      cancelLabel: common('cancel'),
      closeLabel: common('close'),
      tone: 'danger',
    })
    if (ok) disconnect.mutate()
  }

  return (
    <>
      <div className="ua-in">
        <LinkButton href={routes.settings('integrations')} tone="text" icon={<ArrowLeft size={17} aria-hidden="true" />}>
          {t('back')}
        </LinkButton>
      </div>

      <section className="ua-card ua-in" style={{ ['--i' as string]: 1 }} aria-labelledby="gcal-title">
        <div className="ua-ident">
          <Plate kind="accent" size="lg">
            <CalendarDays size={26} />
          </Plate>
          <div>
            <h2 id="gcal-title" className="ua-card-title">
              {t('title')}
            </h2>
            <p className="ua-card-sub">{t('description')}</p>
          </div>
        </div>

        <div>
          {status.isPending ? (
            <Pill>{t('checking')}</Pill>
          ) : connected ? (
            <Pill tone="ok" icon={<CheckCircle2 size={14} aria-hidden="true" />}>
              {t('connected')}
            </Pill>
          ) : (
            <Pill>{t('notConnected')}</Pill>
          )}
        </div>

        {connected ? (
          <dl className="ua-facts">
            {data?.integration?.externalId ? (
              <div>
                <dt>{t('account')}</dt>
                <dd>{data.integration.externalId}</dd>
              </div>
            ) : null}
            <div>
              <dt>{t('lastSync')}</dt>
              <dd>{data?.integration?.lastSyncAt ? when(data.integration.lastSyncAt) : t('never')}</dd>
            </div>
          </dl>
        ) : null}

        {!configured ? (
          <Note tone="warn" icon={<TriangleAlert size={18} aria-hidden="true" />} className="ua-gap-top">
            {t('notConfigured')}
          </Note>
        ) : null}

        <div className="ua-form-actions" data-start="">
          {connected ? (
            <>
              <Button
                tone="primary"
                icon={<RefreshCw size={17} aria-hidden="true" />}
                busy={sync.isPending}
                disabled={sync.isPending}
                onClick={() => sync.mutate(undefined, { onSuccess: () => toast.success(t('syncQueued')) })}
              >
                {t('syncNow')}
              </Button>
              <Button busy={disconnect.isPending} disabled={disconnect.isPending} onClick={() => void onDisconnect()}>
                {t('disconnect')}
              </Button>
            </>
          ) : (
            <Button
              tone="primary"
              busy={connect.isPending}
              disabled={connect.isPending || !configured || status.isPending}
              onClick={() => connect.mutate()}
            >
              {t('connect')}
            </Button>
          )}
        </div>
      </section>
    </>
  )
}
