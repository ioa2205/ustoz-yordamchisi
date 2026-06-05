'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Menu, X } from 'lucide-react'
import { Logo } from './Logo'
import { MarketingLocaleSwitcher } from './MarketingLocaleSwitcher'
import { MarketingThemeToggle } from './MarketingThemeToggle'
import { MARKETING_NAV } from './config'

export function MarketingHeader() {
  const t = useTranslations('marketing')
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Close the mobile menu whenever the route changes.
  useEffect(() => {
    setOpen(false)
  }, [pathname])

  const isActive = (href: string) => pathname === href

  return (
    <header
      className={`sticky top-0 z-50 border-b transition-colors ${
        scrolled
          ? 'border-border bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60'
          : 'border-transparent bg-background'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Logo label={t('brand')} />
          <span className="sr-only">{t('brand')}</span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {MARKETING_NAV.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              aria-current={isActive(item.href) ? 'page' : undefined}
              className={`rounded-md px-3 py-2 text-sm font-medium transition-colors hover:text-foreground ${
                isActive(item.href) ? 'text-foreground' : 'text-muted-foreground'
              }`}
            >
              {t(`nav.${item.key}`)}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <MarketingThemeToggle />
          <MarketingLocaleSwitcher />
          <Link
            href="/login"
            className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            {t('nav.login')}
          </Link>
          <Link
            href="/register"
            className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground shadow-sm transition-colors hover:bg-accent-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            {t('nav.signup')}
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="marketing-mobile-menu"
          aria-label={open ? t('nav.closeMenu') : t('nav.openMenu')}
          className="inline-flex size-10 items-center justify-center rounded-md text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      {open && (
        <div id="marketing-mobile-menu" className="border-t border-border bg-background md:hidden">
          <nav aria-label="Primary mobile" className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-4 sm:px-6">
            {MARKETING_NAV.map((item) => (
              <Link
                key={item.key}
                href={item.href}
                aria-current={isActive(item.href) ? 'page' : undefined}
                className={`rounded-md px-3 py-2.5 text-base font-medium ${
                  isActive(item.href) ? 'bg-secondary text-foreground' : 'text-muted-foreground'
                }`}
              >
                {t(`nav.${item.key}`)}
              </Link>
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-border pt-4">
              <Link
                href="/login"
                className="rounded-md border border-border px-4 py-2.5 text-center text-sm font-semibold text-foreground"
              >
                {t('nav.login')}
              </Link>
              <Link
                href="/register"
                className="rounded-md bg-accent px-4 py-2.5 text-center text-sm font-semibold text-accent-foreground"
              >
                {t('nav.signup')}
              </Link>
              <div className="flex items-center gap-2 pt-2">
                <MarketingThemeToggle />
                <MarketingLocaleSwitcher />
              </div>
            </div>
          </nav>
        </div>
      )}
    </header>
  )
}
