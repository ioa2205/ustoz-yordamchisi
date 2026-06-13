'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ArrowRight, Menu, X } from 'lucide-react'
import { cn } from '@app/ui'
import { Logo } from './Logo'
import { MarketingLocaleSwitcher } from './MarketingLocaleSwitcher'
import { MarketingThemeToggle } from './MarketingThemeToggle'
import { MARKETING_NAV } from './config'

/**
 * Shared marketing chrome. The bar is transparent over the hero, then settles
 * into edge-anchored liquid glass (`.glass-chrome`) as soon as the page scrolls
 * — the same glass the app shell uses, so the landing page wears the product's
 * chrome. Each nav link carries a cobalt underline that springs from its centre
 * on hover and stays lit on the active route.
 */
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

  useEffect(() => {
    setOpen(false)
  }, [pathname])

  const isActive = (href: string) => pathname === href

  return (
    <header
      className={cn(
        'sticky top-0 z-50 transition-colors duration-300',
        scrolled ? 'glass-chrome border-b border-border/60' : 'border-b border-transparent bg-transparent',
      )}
    >
      <div className="mx-auto flex h-[4.25rem] max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <Logo label={t('brand')} />
          <span className="sr-only">{t('brand')}</span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {MARKETING_NAV.map((item) => {
            const active = isActive(item.href)
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'group relative rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {t(`nav.${item.key}`)}
                <span
                  aria-hidden
                  className={cn(
                    'absolute inset-x-3 bottom-1 h-px origin-center rounded-full bg-accent transition-transform duration-[var(--duration-emphasized)] [transition-timing-function:var(--ease-emphasized)]',
                    active ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100',
                  )}
                />
              </Link>
            )
          })}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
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
            className="group inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-panel)] transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            {t('nav.signup')}
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="marketing-mobile-menu"
          aria-label={open ? t('nav.closeMenu') : t('nav.openMenu')}
          className="inline-flex size-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      {open && (
        <div id="marketing-mobile-menu" className="glass-chrome border-t border-border/60 lg:hidden">
          <nav aria-label="Primary mobile" className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-4 sm:px-6">
            {MARKETING_NAV.map((item) => (
              <Link
                key={item.key}
                href={item.href}
                aria-current={isActive(item.href) ? 'page' : undefined}
                className={cn(
                  'rounded-xl px-3 py-2.5 text-base font-medium transition-colors',
                  isActive(item.href) ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:bg-secondary/60',
                )}
              >
                {t(`nav.${item.key}`)}
              </Link>
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-border pt-4">
              <Link
                href="/login"
                className="rounded-full border border-border px-4 py-2.5 text-center text-sm font-semibold text-foreground transition-colors hover:bg-secondary"
              >
                {t('nav.login')}
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-center text-sm font-semibold text-primary-foreground"
              >
                {t('nav.signup')}
                <ArrowRight className="size-3.5" aria-hidden />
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
