import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { FOOTER_NAV } from '@/components/site/nav'
import { Logo } from './kit'
import { LangSwitch } from './LandingHeader'

export async function LandingFooter() {
  const t = await getTranslations('site')
  const tl = await getTranslations('landing')
  const groups = [
    { key: 'product', links: FOOTER_NAV.product, label: (k: string) => t(`nav.${k}`) },
    { key: 'company', links: FOOTER_NAV.company, label: (k: string) => t(`nav.${k}`) },
    { key: 'legal', links: FOOTER_NAV.legal, label: (k: string) => t(`footer.links.${k}`) },
  ] as const
  return (
    <footer className="lp-foot">
      <div className="lp-frame">
        <div className="lp-foot-grid">
          <div>
            <Logo />
            <p className="lp-foot-tag">{tl('tagline')}</p>
          </div>
          {groups.map((group) => (
            <nav key={group.key} aria-label={t(`footer.groups.${group.key}`)}>
              <p className="lp-foot-h">{t(`footer.groups.${group.key}`)}</p>
              <ul>
                {group.links.map((link) => (
                  <li key={link.key}>
                    <Link href={link.href}>{group.label(link.key)}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="lp-foot-bottom">
          <span>
            © {new Date().getFullYear()} {t('brand')}. {tl('footer.rights')}
          </span>
          <LangSwitch />
        </div>
      </div>
    </footer>
  )
}
