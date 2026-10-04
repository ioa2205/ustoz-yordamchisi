'use client'

import { useTranslations } from 'next-intl'
import { useDay } from './sky-driver'

export function DayClock() {
  const t = useTranslations('site.clock')
  const { clock } = useDay()
  return (
    <span className="uyd-clock" aria-hidden="true">
      {t('city')}
      <b>{clock}</b>
    </span>
  )
}
