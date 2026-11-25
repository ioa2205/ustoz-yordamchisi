'use client'

import type { ReactNode } from 'react'
import { Bell, Palette, Plug, ShieldCheck, UserRound } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { PageHead, RouteTabs } from '@/components/desk'
import { routes, type SettingsSection } from '@/lib/routes'

const SECTIONS = [
  { key: 'profile', Icon: UserRound },
  { key: 'preferences', Icon: Palette },
  { key: 'notifications', Icon: Bell },
  { key: 'security', Icon: ShieldCheck },
  { key: 'integrations', Icon: Plug },
] as const

function previewHref(section: SettingsSection) {
  return '/preview-desk/settings?section=' + section
}

export function SettingsFrame({
  children,
  previewSection,
}: {
  children: ReactNode
  previewSection?: SettingsSection
}) {
  const t = useTranslations('app.settings')
  const items = SECTIONS.map(({ key, Icon }) => ({
    href: previewSection ? previewHref(key) : routes.settings(key),
    label: t(`sections.${key}`),
    icon: <Icon size={18} strokeWidth={1.75} aria-hidden="true" />,
  }))

  return (
    <div className="yd-settings">
      <PageHead title={t('title')} />
      <div className="yd-settings-layout">
        <RouteTabs
          items={items}
          label={t('navLabel')}
          className="yd-settings-nav"
          {...(previewSection ? { currentHref: previewHref(previewSection) } : {})}
        />
        <div className="yd-settings-body">{children}</div>
      </div>
    </div>
  )
}
