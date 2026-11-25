import { CalendarDays, School } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Chip, LinkButton } from '@/components/desk'
import { routes } from '@/lib/routes'
import { CalendarStatus, type CalendarConnection } from './CalendarStatus'
import { SettingsCard } from './SettingsCard'

export function IntegrationsContent({ connection }: { connection: CalendarConnection }) {
  const t = useTranslations('app.settings.integrations')
  const calendar = useTranslations('app.settings.googleCalendar')

  return (
    <SettingsCard title={t('title')}>
      <ul className="yd-settings-list">
        <li className="yd-settings-service">
          <span className="yd-settings-service-icon">
            <CalendarDays size={21} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="yd-settings-service-text">
            <div className="yd-settings-service-heading">
              <h3>{calendar('title')}</h3>
              <CalendarStatus connection={connection} />
            </div>
            <p className="yd-hint">{calendar('description')}</p>
          </div>
          <LinkButton href={routes.googleCalendar()} aria-label={t('manageCalendar')}>
            {t('manage')}
          </LinkButton>
        </li>

        <li className="yd-settings-service">
          <span className="yd-settings-service-icon">
            <School size={21} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="yd-settings-service-text">
            <div className="yd-settings-service-heading">
              <h3>{t('emaktab')}</h3>
              <Chip>{t('comingSoon')}</Chip>
            </div>
            <p className="yd-hint">{t('emaktabDesc')}</p>
          </div>
        </li>
      </ul>
    </SettingsCard>
  )
}
