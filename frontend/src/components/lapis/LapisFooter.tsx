import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { starPath } from './girih'

/**
 * The closing plane. A deep lapis foot that answers the portal at the top —
 * you leave the way you came in. Structure is tone and space; there is not a
 * rule or a box anywhere in it.
 */
export async function LapisFooter() {
  const t = await getTranslations('lapis')

  const columns = [
    {
      heading: t('footer.product'),
      links: [
        { href: '/features', label: t('nav.features') },
        { href: '/pricing', label: t('nav.pricing') },
        { href: '/register', label: t('nav.start') },
        { href: '/login', label: t('nav.login') },
      ],
    },
    {
      heading: t('footer.company'),
      links: [
        { href: '/about', label: t('nav.about') },
        { href: '/contact', label: t('nav.contact') },
      ],
    },
    {
      heading: t('footer.legal'),
      links: [
        { href: '/privacy', label: t('footer.privacy') },
        { href: '/terms', label: t('footer.terms') },
      ],
    },
  ]

  return (
    <footer className="bg-[hsl(var(--lapis))] text-[hsl(var(--on-lapis))]">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
        <div className="flex flex-col gap-14 md:flex-row md:justify-between">
          <div className="max-w-[26rem]">
            <div className="flex items-center gap-3">
              <svg viewBox="-14 -14 28 28" className="size-6" aria-hidden focusable="false">
                <path d={starPath(0, 0, 13)} fill="hsl(var(--gold))" />
              </svg>
              <span className="text-[0.95rem] font-semibold tracking-tight">
                {t('brand')}
              </span>
            </div>
            <p className="mt-6 text-sm leading-relaxed text-[hsl(var(--on-lapis-dim))]">
              {t('footer.tagline')}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-x-10 gap-y-10 sm:grid-cols-3 md:gap-x-16">
            {columns.map((col) => (
              <div key={col.heading}>
                <p className="label text-[hsl(var(--gold))]">{col.heading}</p>
                <ul className="mt-5 space-y-3">
                  {col.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="text-sm text-[hsl(var(--on-lapis-dim))] transition-colors duration-150 hover:text-[hsl(var(--gold-lit))]"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-20 flex flex-wrap items-center justify-between gap-4">
          <p className="data text-[hsl(var(--on-lapis-dim))]">
            © {new Date().getFullYear()} {t('brand')}. {t('footer.rights')}
          </p>
          <p className="label text-[hsl(var(--gold))]">{t('footer.madeIn')}</p>
        </div>
      </div>
    </footer>
  )
}
