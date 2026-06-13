'use client'

import { useTranslations } from 'next-intl'
import { AtSign, Bell, CalendarClock, GraduationCap, ShieldCheck, type LucideIcon } from 'lucide-react'
import { Label, Switch } from '@app/ui'
import { SettingsCard } from '@/components/settings/SettingsCard'

const ITEMS: { key: string; Icon: LucideIcon; recommended?: boolean; defaultChecked?: boolean }[] = [
  { key: 'securityAlerts', Icon: ShieldCheck, recommended: true, defaultChecked: true },
  { key: 'weeklyDigest', Icon: CalendarClock },
  { key: 'classroomActivity', Icon: GraduationCap },
  { key: 'reminders', Icon: Bell },
  { key: 'mentions', Icon: AtSign },
]

/** Email notification preferences as a calm, described toggle list. */
export function NotificationsSettings() {
  const t = useTranslations('settings')

  return (
    <SettingsCard title={t('emailNotifications')} description={t('emailNotificationsDesc')}>
      <ul className="divide-y divide-border">
        {ITEMS.map(({ key, Icon, recommended, defaultChecked }) => {
          const id = `notif-${key}`
          return (
            <li key={key} className="flex items-start gap-3 py-4 first:pt-0 last:pb-0">
              <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
                <Icon className="size-[1.1rem]" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Label htmlFor={id} className="cursor-pointer text-sm font-medium">
                    {t(key)}
                  </Label>
                  {recommended ? (
                    <span className="rounded-full bg-accent-100 px-2 py-0.5 text-[0.65rem] font-medium uppercase tracking-wide text-accent-700 dark:bg-accent-900/40 dark:text-accent-200">
                      {t('recommended')}
                    </span>
                  ) : null}
                </div>
                <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{t(`${key}Desc`)}</p>
              </div>
              <Switch id={id} defaultChecked={defaultChecked ?? false} className="mt-1 shrink-0" />
            </li>
          )
        })}
      </ul>
    </SettingsCard>
  )
}
