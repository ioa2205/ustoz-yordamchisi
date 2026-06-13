'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { MoreHorizontal } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  ScrollArea,
  Separator,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  cn,
} from '@app/ui'
import {
  navigationSections,
  settingsNavItem,
  mobileTabItems,
  type NavigationItem,
} from '@/config/navigation'
import { isFeatureEnabled } from '@/config/feature-flags'
import { Brand } from './Brand'
import { LocaleSwitcher } from './LocaleSwitcher'
import { ThemeControls } from './ThemeControls'

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

/**
 * Mobile (< lg) navigation: a glass bottom tab bar (§2.7) with the primary
 * destinations as fixed tabs plus a "More" button that opens a bottom sheet
 * holding the full grouped navigation and the locale / theme controls.
 *
 * Honours `env(safe-area-inset-bottom)` and uses ≥ 44px touch targets. The
 * desktop rail (Sidebar) and this bar are mutually exclusive at `lg`.
 */
export function BottomTabBar() {
  const pathname = usePathname()
  const t = useTranslations('nav')
  const [moreOpen, setMoreOpen] = useState(false)

  const tabs = mobileTabItems.filter((item) => isFeatureEnabled(item.featureFlag))
  const anyTabActive = tabs.some((item) => isActive(pathname, item.href))

  return (
    <>
      <nav
        aria-label="Primary navigation"
        className="glass-chrome fixed inset-x-0 bottom-0 z-40 flex items-stretch border-t border-border/70 pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {tabs.map((item) => (
          <TabLink
            key={item.key}
            item={item}
            label={t(item.key)}
            active={isActive(pathname, item.href)}
          />
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          className={cn(
            'flex min-h-14 flex-1 flex-col items-center justify-center gap-1 px-1 pt-1.5 text-[0.65rem] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
            !anyTabActive ? 'text-accent-700' : 'text-muted-foreground',
          )}
        >
          <span
            className={cn(
              'flex h-7 w-12 items-center justify-center rounded-full transition-colors',
              !anyTabActive && 'bg-accent-100',
            )}
          >
            <MoreHorizontal className="size-[1.125rem]" aria-hidden="true" />
          </span>
          <span className="truncate">{t('more')}</span>
        </button>
      </nav>

      <MoreSheet open={moreOpen} onOpenChange={setMoreOpen} pathname={pathname} />
    </>
  )
}

function TabLink({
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
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex min-h-14 flex-1 flex-col items-center justify-center gap-1 px-1 pt-1.5 text-[0.65rem] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
        active ? 'text-accent-700' : 'text-muted-foreground',
      )}
    >
      <span
        className={cn(
          'flex h-7 w-12 items-center justify-center rounded-full transition-colors',
          active && 'bg-accent-100',
        )}
      >
        <Icon className="size-[1.125rem]" aria-hidden="true" />
      </span>
      <span className="truncate">{label}</span>
    </Link>
  )
}

function MoreSheet({
  open,
  onOpenChange,
  pathname,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  pathname: string
}) {
  const t = useTranslations('nav')
  const close = () => onOpenChange(false)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="flex max-h-[85vh] flex-col gap-0 rounded-t-xl p-0">
        <SheetHeader className="flex-row items-center gap-3 px-page-x pb-3 pt-5">
          <Brand onNavigate={close} />
          <SheetTitle className="sr-only">{t('menu')}</SheetTitle>
          <SheetDescription className="sr-only">{t('menu')}</SheetDescription>
        </SheetHeader>
        <Separator className="bg-border/70" />

        <ScrollArea className="min-h-0 flex-1 px-3 py-3">
          <div className="flex flex-col gap-5">
            {navigationSections.map((section) => {
              const items = section.items.filter((item) => isFeatureEnabled(item.featureFlag))
              if (items.length === 0) return null
              return (
                <div key={section.key} className="space-y-1.5">
                  <p className="px-3 font-mono text-[0.65rem] uppercase tracking-[0.22em] text-muted-foreground">
                    {t(section.key)}
                  </p>
                  <div className="space-y-1">
                    {items.map((item) => (
                      <MoreLink
                        key={item.key}
                        item={item}
                        label={t(item.key)}
                        active={isActive(pathname, item.href)}
                        onNavigate={close}
                      />
                    ))}
                  </div>
                </div>
              )
            })}
            <div className="space-y-1.5">
              <p className="px-3 font-mono text-[0.65rem] uppercase tracking-[0.22em] text-muted-foreground">
                {t('settings')}
              </p>
              <div className="space-y-1">
                <MoreLink
                  item={settingsNavItem}
                  label={t('settings')}
                  active={pathname.startsWith('/settings')}
                  onNavigate={close}
                />
              </div>
            </div>
          </div>
        </ScrollArea>

        <Separator className="bg-border/70" />
        <div className="flex items-center justify-between gap-3 px-page-x py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <span className="font-mono text-[0.65rem] uppercase tracking-[0.22em] text-muted-foreground">
            {t('preferences')}
          </span>
          <div className="flex items-center gap-2">
            <LocaleSwitcher />
            <ThemeControls />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

function MoreLink({
  item,
  label,
  active,
  onNavigate,
}: {
  item: NavigationItem
  label: string
  active: boolean
  onNavigate: () => void
}) {
  const Icon = item.icon
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      onClick={onNavigate}
      className={cn(
        'group relative flex min-h-12 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground outline-none transition-colors hover:bg-accent-50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
        active && 'bg-accent-100 text-accent-900 hover:bg-accent-100 hover:text-accent-900',
      )}
    >
      {active ? (
        <span
          aria-hidden="true"
          className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-accent"
        />
      ) : null}
      <Icon
        className={cn(
          'size-[1.125rem] shrink-0',
          active ? 'text-accent-700' : 'text-muted-foreground group-hover:text-foreground',
        )}
        aria-hidden="true"
      />
      <span className="truncate">{label}</span>
    </Link>
  )
}
