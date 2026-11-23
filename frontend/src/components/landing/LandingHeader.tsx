'use client'

import { useEffect, useId, useRef, useState } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { usePathname, useRouter } from 'next/navigation'
import { localeCookieName, type AppLocale } from '@/i18n-config'
import { setBrowserCookie } from '@/lib/browser-cookie'
import { routes } from '@/lib/routes'
import { LOCALE_LABELS, SITE_NAV } from '@/components/site/nav'
import { Logo } from './kit'

export function LangSwitch({ className }: { className?: string }) {
  const locale = useLocale()
  const t = useTranslations('site.nav')
  const router = useRouter()
  return (
    <div className={['lp-lang', className].filter(Boolean).join(' ')} role="group" aria-label={t('language')}>
      {(['uz', 'ru', 'en'] as const).map((item: AppLocale) => (
        <button
          key={item}
          type="button"
          lang={item}
          aria-label={LOCALE_LABELS[item].long}
          aria-pressed={locale === item}
          onClick={() => {
            if (item === locale) return
            setBrowserCookie(localeCookieName, item)
            router.refresh()
          }}
        >
          {LOCALE_LABELS[item].short}
        </button>
      ))}
    </div>
  )
}

export function LandingHeader() {
  const t = useTranslations('site.nav')
  const tLanding = useTranslations('landing')
  const [stuck, setStuck] = useState(false)
  const [open, setOpen] = useState(false)
  const [signedIn, setSignedIn] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const sheetId = useId()
  const pathname = usePathname()
  const here = (href: string) => (pathname === href || pathname.startsWith(`${href}/`) ? 'page' : undefined)

  useEffect(() => {
    setSignedIn(/(?:^|;\s*)uy-in=1(?:;|$)/.test(document.cookie))
  }, [])

  useEffect(() => {
    const onScroll = () => setStuck(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    const onResize = () => window.innerWidth > 960 && setOpen(false)
    document.addEventListener('keydown', onKey)
    window.addEventListener('resize', onResize)
    return () => {
      document.body.style.overflow = previous
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', onResize)
    }
  }, [open])

  return (
    <header className="lp-top" data-stuck={stuck} data-open={open}>
      <div className="lp-frame lp-top-in">
        <Logo />
        <nav className="lp-nav" aria-label={t('primary')}>
          {SITE_NAV.map((item) => (
            <Link key={item.key} href={item.href} aria-current={here(item.href)}>
              {t(item.key)}
            </Link>
          ))}
        </nav>
        <div className="lp-top-end">
          <LangSwitch className="lp-top-lang" />
          {signedIn ? (
            <Link href={routes.today()} className="lp-btn lp-btn-ink lp-top-cta">
              {tLanding('openApp')}
            </Link>
          ) : (
            <>
              <Link href="/login" className="lp-login">
                {t('login')}
              </Link>
              <Link href="/register" className="lp-btn lp-btn-ink lp-top-cta">
                {t('start')}
              </Link>
            </>
          )}
          <button
            ref={button}
            type="button"
            className="lp-burger"
            aria-expanded={open}
            aria-controls={sheetId}
            aria-label={open ? t('closeMenu') : t('openMenu')}
            onClick={() => setOpen((value) => !value)}
          >
            <span />
            <span />
          </button>
        </div>
      </div>
      <div id={sheetId} className="lp-sheet" hidden={!open}>
        <nav aria-label={t('primary')}>
          {SITE_NAV.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              aria-current={here(item.href)}
              onClick={() => setOpen(false)}
            >
              {t(item.key)}
            </Link>
          ))}
          {signedIn ? null : (
            <Link href="/login" onClick={() => setOpen(false)}>
              {t('login')}
            </Link>
          )}
        </nav>
        {signedIn ? (
          <Link href={routes.today()} className="lp-btn lp-btn-ink lp-sheet-cta" onClick={() => setOpen(false)}>
            {tLanding('openApp')}
          </Link>
        ) : (
          <Link href="/register" className="lp-btn lp-btn-ink lp-sheet-cta" onClick={() => setOpen(false)}>
            {t('start')}
          </Link>
        )}
        <LangSwitch />
      </div>
    </header>
  )
}
