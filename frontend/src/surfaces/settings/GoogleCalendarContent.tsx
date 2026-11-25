import { ArrowLeft, CalendarDays, RefreshCw } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { GoogleCalendarStatus } from '@app/types'
import { Button, LinkButton, Note, Problem } from '@/components/desk'
import { routes } from '@/lib/routes'
import { useWhen } from '@/lib/use-when'
import { CalendarStatus } from './CalendarStatus'
import { SettingsCard } from './SettingsCard'

export interface CalendarReturn {
  status: 'connected' | 'error'
  code: string | null
}

export function GoogleCalendarContent({
  data,
  failed,
  result,
  connecting,
  disconnecting,
  syncing,
  onConnect,
  onDisconnect,
  onRetry,
  onSync,
}: {
  data: GoogleCalendarStatus | undefined
  failed: boolean
  result: CalendarReturn | null
  connecting: boolean
  disconnecting: boolean
  syncing: boolean
  onConnect: () => void
  onDisconnect: () => void
  onRetry: () => void
  onSync: () => void
}) {
  const t = useTranslations('app.settings.googleCalendar')
  const states = useTranslations('app.states')
  const when = useWhen()
  const connected = data?.connected === true
  const account = data?.integration?.externalId
  const lastSync = data?.integration?.lastSyncAt

  return (
    <>
      <LinkButton
        href={routes.settings('integrations')}
        tone="text"
        className="yd-settings-back"
        icon={<ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />}
      >
        {t('back')}
      </LinkButton>

      {result ? (
        <div role={result.status === 'connected' ? 'status' : 'alert'}>
          <Note tone={result.status === 'connected' ? 'success' : 'danger'}>
            {t(result.status === 'connected' ? 'connectedNote' : 'errorNote')}
            {result.status === 'error' && result.code ? (
              <div>{states('reference', { id: result.code })}</div>
            ) : null}
          </Note>
        </div>
      ) : null}

      <SettingsCard
        title={
          <span className="yd-settings-service-heading">
            <CalendarDays size={20} strokeWidth={1.75} aria-hidden="true" />
            {t('title')}
          </span>
        }
        sub={t('description')}
      >
        {failed ? (
          <Problem title={t('statusUnavailable')} retryLabel={states('retry')} onRetry={onRetry} />
        ) : (
          <>
            <div>
              <CalendarStatus connection={data ? connected ? 'connected' : 'notConnected' : 'checking'} />
            </div>
            {connected ? (
              <dl className="yd-settings-facts">
                {account ? <div><dt>{t('account')}</dt><dd>{account}</dd></div> : null}
                <div><dt>{t('lastSync')}</dt><dd>{lastSync ? when(lastSync) : t('never')}</dd></div>
              </dl>
            ) : null}

            {data?.configured === false ? <Note>{t('notConfigured')}</Note> : null}

            <div className="yd-settings-actions">
              {connected ? (
                <>
                  <Button
                    tone="primary"
                    icon={<RefreshCw size={17} strokeWidth={1.75} aria-hidden="true" />}
                    onClick={onSync}
                    loading={syncing}
                    disabled={disconnecting}
                  >
                    {t('syncNow')}
                  </Button>
                  <Button tone="danger" loading={disconnecting} disabled={syncing} onClick={onDisconnect}>
                    {t('disconnect')}
                  </Button>
                </>
              ) : (
                <Button tone="primary" loading={connecting} disabled={!data?.configured} onClick={onConnect}>
                  {t('connect')}
                </Button>
              )}
            </div>
          </>
        )}
      </SettingsCard>
    </>
  )
}
