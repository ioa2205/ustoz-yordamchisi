'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Menu, X } from 'lucide-react'
import { SiteBrand, Wrap } from './primitives'
import { LanguageMenu } from './controls'
import { SITE_NAV } from './nav'

export function SiteHeader() {
  const t = useTranslations('site.nav')
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [stuck, setStuck] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const drawerId = useId()

  // Close the drawer whenever the route changes, so a tap on a nav link doesn't
  // leave the sheet hanging over the new page.
  useEffect(() => {
    setOpen(false)
  }, [pathname])

  useEffect(() => {
    const onScroll = () => setStuck(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // While the drawer is open it owns the screen: lock the page behind it and
  // let Escape dismiss it from anywhere.
  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        menuButton.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const isCurrent = useCallback(
    (href: string) => pathname === href || pathname.startsWith(`${href}/`),
    [pathname],
  )

  return (
    <header className="uy-header" data-stuck={stuck} data-open={open}>
      <Wrap>
        <div className="uy-header-inner">
          <SiteBrand />

          <nav className="uy-nav" aria-label={t('primary')}>
            {SITE_NAV.map((item) => (
              <Link
                key={item.key}
                href={item.href}
                aria-current={isCurrent(item.href) ? 'page' : undefined}
              >
                {t(item.key)}
              </Link>
            ))}
          </nav>

          <div className="uy-header-actions">
            <LanguageMenu />
            <Link href="/login" className="uy-login">
              {t('login')}
            </Link>
            <Link href="/register" className="uy-btn uy-btn-sm uy-header-cta">
              {t('start')}
            </Link>
            <button
              ref={menuButton}
              type="button"
              className="uy-icon-btn uy-menu-btn"
              aria-label={open ? t('closeMenu') : t('openMenu')}
              aria-expanded={open}
              aria-controls={drawerId}
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </Wrap>

      {open ? (
        <div id={drawerId} className="uy-drawer">
          <Wrap>
            <div className="uy-drawer-inner">
              <nav aria-label={t('primary')}>
                {[...SITE_NAV, { key: 'contact' as const, href: '/contact' }].map(
                  (item, index) => (
                    <Link
                      key={item.key}
                      href={item.href}
                      aria-current={isCurrent(item.href) ? 'page' : undefined}
                      style={{ '--i': index } as React.CSSProperties}
                    >
                      {t(item.key)}
                    </Link>
                  ),
                )}
              </nav>
              <div className="uy-drawer-foot">
                <Link href="/login" className="uy-btn uy-btn-outline">
                  {t('login')}
                </Link>
                <Link href="/register" className="uy-btn">
                  {t('start')}
                </Link>
              </div>
            </div>
          </Wrap>
        </div>
      ) : null}
    </header>
  )
}
