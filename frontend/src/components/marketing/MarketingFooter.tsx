import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { Instagram, Linkedin, Send } from 'lucide-react'
import { Logo } from './Logo'
import { MarketingLocaleSwitcher } from './MarketingLocaleSwitcher'
import { FOOTER_COLUMNS, LINK_HREF } from './config'

const SOCIALS = [
  { label: 'Telegram', href: 'https://t.me/ustozyordamchisi', icon: Send },
  { label: 'Instagram', href: 'https://instagram.com/ustozyordamchisi', icon: Instagram },
  { label: 'LinkedIn', href: 'https://linkedin.com/company/ustozyordamchisi', icon: Linkedin },
]

export async function MarketingFooter() {
  const t = await getTranslations('marketing')
  const year = new Date().getFullYear()

  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.5fr_repeat(3,1fr)]">
          <div className="max-w-xs">
            <Link href="/" className="inline-flex rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Logo label={t('brand')} />
            </Link>
            <p className="mt-4 text-sm text-muted-foreground">{t('footer.tagline')}</p>
            <ul className="mt-5 flex gap-2">
              {SOCIALS.map(({ label, href, icon: Icon }) => (
                <li key={label}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="inline-flex size-9 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                  >
                    <Icon className="size-4" aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {FOOTER_COLUMNS.map((column) => (
            <nav key={column.key} aria-label={t(`footer.${column.key}`)}>
              <h2 className="text-sm font-semibold text-foreground">{t(`footer.${column.key}`)}</h2>
              <ul className="mt-4 space-y-3">
                {column.links.map((link) => (
                  <li key={link}>
                    <Link
                      href={LINK_HREF[link] ?? '/'}
                      className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {t(`footer.links.${link}`)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-border pt-6 sm:flex-row sm:items-center">
          <p className="text-sm text-muted-foreground">
            © {year} {t('brand')}. {t('footer.rights')}
          </p>
          <MarketingLocaleSwitcher />
        </div>
      </div>
    </footer>
  )
}
