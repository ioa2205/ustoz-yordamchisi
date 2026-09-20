import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { SiteBrand, Wrap } from './primitives'

const LINKS = [
  { key: 'product', href: '/product' },
  { key: 'schools', href: '/for-schools' },
  { key: 'pricing', href: '/pricing' },
  { key: 'about', href: '/about' },
  { key: 'contact', href: '/contact' },
] as const

export async function SiteFooter() {
  const t = await getTranslations('site')
  const year = new Date().getFullYear()

  return (
    <footer className="uy-footer">
      <Wrap>
        <div className="uya-footer-main">
          <SiteBrand />
          <nav aria-label={t('footer.groups.product')}>
            {LINKS.map((item) => <Link key={item.key} href={item.href}>{t(`nav.${item.key}`)}</Link>)}
          </nav>
          <p>© {year} {t('brand')}</p>
        </div>

        <div className="uya-footer-legal">
          <p>{t('footer.tagline')}</p>
          <nav aria-label={t('footer.groups.legal')}>
            <Link href="/privacy">{t('footer.links.privacy')}</Link>
            <Link href="/terms">{t('footer.links.terms')}</Link>
          </nav>
        </div>
      </Wrap>
    </footer>
  )
}
