'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { toast } from '@app/ui'
import { useConfirm } from '@/components/desk'
import {
  useConnectGoogleCalendar,
  useDisconnectGoogleCalendar,
  useGoogleCalendarStatus,
  useSyncGoogleCalendar,
} from '@/features/integrations/google-calendar-hooks'
import { routes } from '@/lib/routes'
import { GoogleCalendarContent, type CalendarReturn } from './GoogleCalendarContent'

export function GoogleCalendarView({
  callback,
  code,
}: {
  callback: CalendarReturn['status'] | null
  code: string | null
}) {
  const t = useTranslations('app.settings.googleCalendar')
  const common = useTranslations('app.common')
  const router = useRouter()
  const confirm = useConfirm()
  const status = useGoogleCalendarStatus()
  const connect = useConnectGoogleCalendar()
  const disconnect = useDisconnectGoogleCalendar()
  const sync = useSyncGoogleCalendar()
  const { refetch } = status
  const [result, setResult] = useState<CalendarReturn | null>(callback ? { status: callback, code } : null)

  useEffect(() => {
    if (!callback) return
    setResult({ status: callback, code })
    if (callback === 'connected') void refetch()
    router.replace(routes.googleCalendar(), { scroll: false })
  }, [callback, code, refetch, router])

  async function disconnectCalendar() {
    const ok = await confirm({
      title: t('disconnectTitle'),
      body: t('disconnectBody'),
      confirmLabel: t('disconnect'),
      cancelLabel: common('cancel'),
      closeLabel: common('close'),
      tone: 'danger',
    })
    if (ok) disconnect.mutate(undefined, { onSuccess: () => setResult(null) })
  }

  return (
    <GoogleCalendarContent
      data={status.data}
      failed={status.isError && !status.data}
      result={result}
      connecting={connect.isPending}
      disconnecting={disconnect.isPending}
      syncing={sync.isPending}
      onConnect={() => connect.mutate()}
      onDisconnect={() => void disconnectCalendar()}
      onRetry={() => void refetch()}
      onSync={() => sync.mutate(undefined, { onSuccess: () => toast.success(t('syncQueued')) })}
    />
  )
}
