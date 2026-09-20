'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Tooltip, TooltipContent, TooltipTrigger } from '@app/ui'
import {
  helpNavItem,
  isNavActive,
  navigationSections,
  settingsNavItem,
  type NavigationItem,
} from '@/config/navigation'
import { isFeatureEnabled } from '@/config/feature-flags'
import { useUiStore } from '@/stores/ui-store'
import { Brand } from './Brand'
import { NavPending } from './NavPending'

/**
 * Desktop rail (≥ 1024px): the dark, full-height column from the navigation
 * sheet — brand, three groups in the order a teacher's day runs, and settings
 * and help at the foot. Collapses to icons; AppShell resolves the persisted
 * state (and owns the layout attribute), so it arrives here as a prop.
 */
export function Sidebar({ mini }: { mini: boolean }) {
  const pathname = usePathname()
  const t = useTranslations('nav')
  const setMini = useUiStore((state) => state.setSidebarCollapsed)

  return (
    <aside className="uy ua-rail">
      <div className="ua-rail-head">
        <Brand />
        <button
          type="button"
          className="ua-rail-toggle"
          onClick={() => setMini(!mini)}
          aria-label={mini ? t('shell.expand') : t('shell.collapse')}
          title={mini ? t('shell.expand') : t('shell.collapse')}
        >
          {mini ? (
            <PanelLeftOpen size={18} aria-hidden="true" />
          ) : (
            <PanelLeftClose size={18} aria-hidden="true" />
          )}
        </button>
      </div>

      <nav className="ua-rail-nav" aria-label={t('shell.primary')}>
        {navigationSections.map((section) => {
          const items = section.items.filter((item) => isFeatureEnabled(item.featureFlag))
          if (items.length === 0) return null
          const labelId = `ua-rail-${section.key}`
          return (
            <div key={section.key} className="ua-rail-group" role="group" aria-labelledby={labelId}>
              <p id={labelId} className="ua-rail-label">
                {t(section.key)}
              </p>
              {items.map((item) => (
                <RailLink
                  key={item.key}
                  item={item}
                  label={t(item.key)}
                  active={isNavActive(pathname, item.href)}
                  mini={mini}
                />
              ))}
            </div>
          )
        })}
      </nav>

      <div className="ua-rail-foot">
        <RailLink
          item={settingsNavItem}
          label={t('settings')}
          active={isNavActive(pathname, settingsNavItem.href)}
          mini={mini}
        />
        <RailLink item={helpNavItem} label={t('help')} active={false} mini={mini} />
      </div>
    </aside>
  )
}

function RailLink({
  item,
  label,
  active,
  mini,
}: {
  item: NavigationItem
  label: string
  active: boolean
  mini: boolean
}) {
  const Icon = item.icon
  const link = (
    <Link href={item.href} className="ua-rail-item" aria-current={active ? 'page' : undefined}>
      <Icon aria-hidden="true" strokeWidth={1.85} />
      <span>{label}</span>
      <NavPending />
    </Link>
  )
  if (!mini) return link
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={10} className="uy ua-tip">
        {label}
      </TooltipContent>
    </Tooltip>
  )
}
