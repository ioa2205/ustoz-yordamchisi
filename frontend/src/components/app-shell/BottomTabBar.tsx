'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Ellipsis, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  helpNavItem,
  isNavActive,
  mobileTabItems,
  navigationSections,
  settingsNavItem,
  type NavigationItem,
} from '@/config/navigation'
import { isFeatureEnabled } from '@/config/feature-flags'
import { LanguageMenu, ThemeToggle } from '@/components/site/controls'
import { useModalSheet } from '@/lib/use-modal-sheet'
import { Brand } from './Brand'
import { NavPending } from './NavPending'

/**
 * Mobile (< 1024px) navigation, as on the sheet: four fixed tabs and "More",
 * which opens a bottom sheet holding every destination plus language and
 * theme. Tabs are 52px tall, and the bar sits above the home indicator.
 */
export function BottomTabBar() {
  const pathname = usePathname()
  const t = useTranslations('nav')
  const [open, setOpen] = useState(false)
  const moreButton = useRef<HTMLButtonElement>(null)

  const tabs = mobileTabItems.filter((item) => isFeatureEnabled(item.featureFlag))
  const onTab = tabs.some((item) => isNavActive(pathname, item.href))

  // Following a link inside the sheet changes the route; the sheet goes with it.
  useEffect(() => {
    setOpen(false)
  }, [pathname])

  const close = useCallback(() => {
    setOpen(false)
    moreButton.current?.focus()
  }, [])

  return (
    <>
      <nav className="uy ua-tabs" aria-label={t('shell.primary')}>
        {tabs.map((item) => {
          const Icon = item.icon
          return (
            <Link
              key={item.key}
              href={item.href}
              className="ua-tab"
              aria-current={isNavActive(pathname, item.href) ? 'page' : undefined}
            >
              <Icon size={22} aria-hidden="true" strokeWidth={1.85} />
              <span>{t(item.key)}</span>
              <NavPending />
            </Link>
          )
        })}
        <button
          ref={moreButton}
          type="button"
          className="ua-tab"
          data-active={!onTab}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          <Ellipsis size={22} aria-hidden="true" />
          <span>{t('more')}</span>
        </button>
      </nav>

      {open ? <MoreSheet pathname={pathname} onClose={close} /> : null}
    </>
  )
}

function MoreSheet({ pathname, onClose }: { pathname: string; onClose: () => void }) {
  const t = useTranslations('nav')
  const panel = useRef<HTMLDivElement>(null)

  useModalSheet(panel, onClose, {
    // The language menu inside the sheet closes itself on Escape first.
    ignoreEscape: () => Boolean(panel.current?.querySelector('.uy-lang-menu')),
  })

  return (
    <div className="ua-more">
      {/* The scrim is a pointer convenience; Escape and the close button are
          the keyboard's way out, so it stays out of the tab order. */}
      <div className="ua-more-scrim" aria-hidden="true" onClick={onClose} />
      <div
        ref={panel}
        className="uy ua-more-panel"
        role="dialog"
        aria-modal="true"
        aria-label={t('menu')}
        tabIndex={-1}
      >
        <div className="ua-more-head">
          <Brand onNavigate={onClose} />
          <LanguageMenu />
          <ThemeToggle />
          <button type="button" className="ua-icon" aria-label={t('shell.close')} onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <nav className="ua-more-nav" aria-label={t('shell.primary')}>
          {navigationSections.map((section) => {
            const items = section.items.filter((item) => isFeatureEnabled(item.featureFlag))
            if (items.length === 0) return null
            return (
              <div key={section.key} className="ua-more-group">
                <p className="uy-eyebrow">{t(section.key)}</p>
                {items.map((item) => (
                  <SheetLink
                    key={item.key}
                    item={item}
                    label={t(item.key)}
                    active={isNavActive(pathname, item.href)}
                  />
                ))}
              </div>
            )
          })}
          <div className="ua-more-group">
            <SheetLink
              item={settingsNavItem}
              label={t('settings')}
              active={isNavActive(pathname, settingsNavItem.href)}
            />
            <SheetLink item={helpNavItem} label={t('help')} active={false} />
          </div>
        </nav>
      </div>
    </div>
  )
}

function SheetLink({
  item,
  label,
  active,
}: {
  item: NavigationItem
  label: string
  active: boolean
}) {
  const Icon = item.icon
  return (
    <Link href={item.href} className="ua-more-item" aria-current={active ? 'page' : undefined}>
      <Icon size={20} aria-hidden="true" strokeWidth={1.85} />
      {label}
      <NavPending />
    </Link>
  )
}
