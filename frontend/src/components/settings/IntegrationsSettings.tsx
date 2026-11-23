'use client'

import { useTranslations } from 'next-intl'
import { CalendarDays, CheckCircle2, School } from 'lucide-react'
import { LinkButton, Pill, Plate } from '@/components/ua'
import { SettingsCard } from '@/components/settings/SettingsCard'
import { useGoogleCalendarStatus } from '@/features/integrations/google-calendar-hooks'
import { routes } from '@/lib/routes'

/** The services the app can talk to, each with its state at a glance. */
export function IntegrationsSettings() {
  const t = useTranslations('settings.integrations')
  const g = useTranslations('settings.googleCalendar')
  const status = useGoogleCalendarStatus()
  const connected = Boolean(status.data?.connected)

  return (
    <SettingsCard title={t('title')} sub={t('sub')}>
      <ul className="ua-set-list">
        <li className="ua-set-row">
          <Plate kind="accent">
            <CalendarDays size={21} />
          </Plate>
          <div className="ua-set-text">
            <b>
              {g('title')}
              {status.isPending ? (
                <Pill>{g('checking')}</Pill>
              ) : connected ? (
                <Pill tone="ok" icon={<CheckCircle2 size={14} aria-hidden="true" />}>
                  {g('connected')}
                </Pill>
              ) : (
                <Pill>{g('notConnected')}</Pill>
              )}
            </b>
            <p>{g('description')}</p>
          </div>
          <LinkButton href={routes.googleCalendar()} size="sm">
            {t('manage')}
          </LinkButton>
        </li>
        <li className="ua-set-row" data-muted="">
          <Plate>
            <School size={21} />
          </Plate>
          <div className="ua-set-text">
            <b>
              {t('emaktab')}
              <Pill>{t('comingSoon')}</Pill>
            </b>
            <p>{t('emaktabDesc')}</p>
          </div>
        </li>
      </ul>
    </SettingsCard>
  )
}
