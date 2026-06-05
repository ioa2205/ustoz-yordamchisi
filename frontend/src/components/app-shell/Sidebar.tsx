'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  Button,
  ScrollArea,
  Separator,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  cn,
} from '@app/ui'
import {
  navigationSections,
  settingsNavItem,
  type NavigationItem,
} from '@/config/navigation'
import { isFeatureEnabled } from '@/config/feature-flags'
import { useUiStore } from '@/stores/ui-store'

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  const t = useTranslations('nav')
  const collapsed = useUiStore((state) => state.sidebarCollapsed)
  const setCollapsed = useUiStore((state) => state.setSidebarCollapsed)

  return (
    <aside
      className={cn(
        'flex h-full flex-col border-r bg-card transition-[width] duration-200 ease-standard',
        collapsed ? 'w-shell-sidebar-collapsed' : 'w-shell-sidebar',
      )}
    >
      <div className="flex h-16 items-center gap-3 px-4">
        <Link
          href="/dashboard"
          {...(onNavigate ? { onClick: onNavigate } : {})}
          className="flex min-w-0 items-center gap-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-accent to-accent-700 font-serif text-lg leading-none font-semibold text-accent-foreground shadow-[0_8px_20px_-8px_hsl(var(--accent)/0.5)]">
            U
          </span>
          {!collapsed ? (
            <span className="flex min-w-0 flex-col leading-none">
              <span className="font-serif text-lg font-semibold tracking-tight">Ustoz</span>
              <span className="mt-0.5 text-[10px] font-bold tracking-[0.16em] text-muted-foreground">
                YORDAMCHISI
              </span>
            </span>
          ) : null}
        </Link>
        <Button
          variant="ghost"
          size="icon"
          className="ml-auto hidden lg:inline-flex"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed(!collapsed)}
        >
          {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
        </Button>
      </div>

      <ScrollArea className="flex-1 px-3">
        <nav className="flex flex-col gap-5 py-3" aria-label="Primary navigation">
          {navigationSections.map((section) => {
            const items = section.items.filter((item) => isFeatureEnabled(item.featureFlag))
            if (items.length === 0) return null
            return (
              <div key={section.key} className="space-y-2">
                {!collapsed ? (
                  <p className="px-3 font-mono text-[0.65rem] uppercase tracking-[0.22em] text-muted-foreground/80">
                    {t(section.key)}
                  </p>
                ) : null}
                <div className="space-y-1">
                  {items.map((item) => {
                    const props = onNavigate ? { onNavigate } : {}
                    return (
                      <SidebarLink
                        key={item.key}
                        item={item}
                        label={t(item.key)}
                        active={isActive(pathname, item.href)}
                        collapsed={collapsed}
                        {...props}
                      />
                    )
                  })}
                </div>
              </div>
            )
          })}
        </nav>
      </ScrollArea>

      <div className="p-3">
        <Separator className="mb-3" />
        <SidebarLink
          item={settingsNavItem}
          label={t('settings')}
          active={pathname.startsWith('/settings')}
          collapsed={collapsed}
          {...(onNavigate ? { onNavigate } : {})}
        />
      </div>
    </aside>
  )
}

function SidebarLink({
  item,
  label,
  active,
  collapsed,
  onNavigate,
}: {
  item: NavigationItem
  label: string
  active: boolean
  collapsed: boolean
  onNavigate?: () => void
}) {
  const Icon = item.icon
  const content = (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      {...(onNavigate ? { onClick: onNavigate } : {})}
      className={cn(
        'group relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground outline-none transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
        active && 'bg-accent-100 text-accent-800 dark:bg-accent-900/30 dark:text-accent-100',
        collapsed && 'justify-center px-0',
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
          'size-4 shrink-0 transition-colors',
          active ? 'text-accent' : 'text-muted-foreground group-hover:text-foreground',
        )}
        aria-hidden="true"
      />
      {!collapsed ? <span className="truncate">{label}</span> : null}
    </Link>
  )

  if (!collapsed) return content
  return (
    <Tooltip>
      <TooltipTrigger asChild>{content}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  )
}

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}
