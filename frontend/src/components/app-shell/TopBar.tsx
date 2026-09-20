'use client'

import { useEffect, useRef, useState } from 'react'
import { Search } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { LanguageMenu } from '@/components/site/controls'
import { NotificationsMenu } from '@/components/notifications/NotificationsMenu'
import { useUiStore } from '@/stores/ui-store'
import { Brand } from './Brand'
import { SearchField, SearchSheet, type SearchFieldHandle } from './search/Search'
import { UserMenu, type ShellUser } from './UserMenu'

const WIDE = '(min-width: 720px)'

/**
 * Top bar: search, then language, notifications and the account — the order
 * on the navigation sheet. Below the rail breakpoint it carries the brand
 * mark, and under 720px search becomes an icon that opens it full screen.
 * There is no rule under it: tone separates it from the page, and a soft
 * shadow appears only once the page scrolls beneath.
 */
export function TopBar({ user }: { user: ShellUser }) {
  const t = useTranslations('nav.shell')
  const searchRequested = useUiStore((state) => state.commandPaletteOpen)
  const searchSeed = useUiStore((state) => state.commandPaletteSeed)
  const setSearchRequested = useUiStore((state) => state.setCommandPaletteOpen)
  const field = useRef<SearchFieldHandle>(null)
  const [sheet, setSheet] = useState<{ seed: string } | null>(null)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Ctrl/⌘K (and anything else that asks for search through the store) lands
  // here: in the field on a wide screen, full screen on a phone.
  useEffect(() => {
    if (!searchRequested) return
    if (window.matchMedia(WIDE).matches) field.current?.focus(searchSeed)
    else setSheet({ seed: searchSeed })
    setSearchRequested(false)
  }, [searchRequested, searchSeed, setSearchRequested])

  return (
    <header className="uy ua-top" data-scrolled={scrolled}>
      <Brand className="ua-top-brand" />

      <SearchField ref={field} />

      <div className="ua-top-end">
        <button
          type="button"
          className="ua-icon ua-search-icon"
          aria-label={t('searchShort')}
          aria-haspopup="dialog"
          onClick={() => setSheet({ seed: '' })}
        >
          <Search size={20} aria-hidden="true" />
        </button>
        <LanguageMenu />
        <NotificationsMenu />
        <UserMenu user={user} />
      </div>

      {sheet ? <SearchSheet seed={sheet.seed} onClose={() => setSheet(null)} /> : null}
    </header>
  )
}
