'use client'

import '@/styles/site.css'
import '@/styles/app.css'
import '@/styles/app-sections.css'

import { useEffect, type ReactNode } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslations } from 'next-intl'
import { TooltipProvider } from '@app/ui'
import { useUiStore } from '@/stores/ui-store'
import { useHydrated } from '@/lib/use-hydrated'
import { setBrowserCookie } from '@/lib/browser-cookie'
import { ScribeProvider } from '@/features/scribe/ScribeProvider'
import { ClassScribeWidget } from '@/features/scribe/ClassScribeWidget'
import { ConfirmProvider } from '@/components/ua/Dialog'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import { BottomTabBar } from './BottomTabBar'
import type { ShellUser } from './UserMenu'

/**
 * The authenticated app's frame (concept 33): dark rail on the left from
 * 1024px, a top bar over the page, and a bottom tab bar below that width.
 *
 * The root is `.ua`, which carries the design system's palette but not its
 * element resets. Rebuilt pages opt in with `.ua-page` (layered resets, so a
 * Tailwind utility inside one still wins); the `.ua-*` kit lives in app.css.
 */
export function AppShell({
  children,
  user,
  railMini = false,
}: {
  children: ReactNode
  user: ShellUser
  /** The rail state the server read from the `app-rail` cookie. */
  railMini?: boolean | undefined
}) {
  const t = useTranslations('nav.shell')
  const hydrated = useHydrated()
  const storedMini = useUiStore((state) => state.sidebarCollapsed)
  const requestSearch = useUiStore((state) => state.setCommandPaletteOpen)
  // The preference lives in localStorage, which the server can't see; a cookie
  // mirrors it so the first paint already has the rail the teacher left.
  const mini = hydrated ? storedMini : railMini

  useEffect(() => {
    if (hydrated) setBrowserCookie('app-rail', storedMini ? 'mini' : 'full')
  }, [hydrated, storedMini])

  // Ctrl/⌘K from anywhere; the top bar decides where search opens.
  useHotkeys(
    'mod+k',
    (event) => {
      event.preventDefault()
      requestSearch(true)
    },
    { enableOnFormTags: true, enableOnContentEditable: true },
    [requestSearch],
  )

  return (
    // TooltipProvider stays at the root: pages inside the shell use Radix
    // tooltips and rely on it being here.
    <TooltipProvider delayDuration={200}>
      <ScribeProvider>
        <ConfirmProvider>
          <div className="ua" data-rail={mini ? 'mini' : 'full'}>
            <a href="#main" className="uy-skip">
              {t('skip')}
            </a>
            <Sidebar mini={mini} />
            <div className="ua-main">
              <TopBar user={user} />
              <main id="main" className="ua-content" tabIndex={-1}>
                {children}
              </main>
            </div>
            <BottomTabBar />
          </div>
          <ClassScribeWidget />
        </ConfirmProvider>
      </ScribeProvider>
    </TooltipProvider>
  )
}
