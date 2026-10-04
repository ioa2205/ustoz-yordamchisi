import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { SiteBrand, Wrap } from './primitives'
import { DaySection } from './day/kit'

const LINKS = [
  { key: 'nav.product', href: '/product' },
  { key: 'nav.schools', href: '/for-schools' },
  { key: 'nav.pricing', href: '/pricing' },
  { key: 'nav.about', href: '/about' },
  { key: 'nav.contact', href: '/contact' },
  { key: 'footer.links.privacy', href: '/privacy' },
  { key: 'footer.links.terms', href: '/terms' },
] as const
export async function SiteFooter() {
  const t = await getTranslations('site')
  return (
    <DaySection as="footer" day={1} cover={0.3} minute={1320} className="uyd-foot">
      <Wrap>
        <div>
          <SiteBrand />
          <p className="uyd-tag">{t('footer.tagline')}</p>
        </div>
        <nav aria-label={t('footer.groups.product')}>
          {LINKS.map((item) => (
            <Link key={item.key} href={item.href}>
              {t(item.key)}
            </Link>
          ))}
        </nav>
        <p className="uyd-legal">
          <span>
            © {new Date().getFullYear()} {t('brand')}
          </span>
          <span>{t('footer.place')}</span>
        </p>
      </Wrap>
    </DaySection>
  )
}
