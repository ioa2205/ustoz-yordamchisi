'use client'

import { useTranslations } from 'next-intl'
import { Lock, LogOut } from 'lucide-react'
import { Button } from '@/components/desk'
import { LogoMark } from '@/components/brand/LogoMark'

/** The live page's own bar: logo, what is being taught, and the way out. */
export function FocusBar({ title, onLeave }: { title: string; onLeave: () => void }) {
  const t = useTranslations('app.live')
  return (
    <header className="yd-live-bar">
      <LogoMark size={28} className="yd-live-logo" />
      <h1 className="yd-live-title">{title}</h1>
      <span className="yd-live-private">
        <Lock size={14} strokeWidth={1.75} aria-hidden="true" />
        <span>{t('focus.private')}</span>
      </span>
      <Button
        tone="quiet"
        size="sm"
        icon={<LogOut size={16} strokeWidth={1.75} aria-hidden="true" />}
        onClick={onLeave}
      >
        {t('focus.leave')}
      </Button>
    </header>
  )
}
