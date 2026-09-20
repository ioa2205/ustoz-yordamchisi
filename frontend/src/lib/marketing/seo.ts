import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { env } from '@/lib/env'

export const MARKETING_PATHS = {
  home: '/',
  product: '/product',
  schools: '/for-schools',
  pricing: '/pricing',
  about: '/about',
  contact: '/contact',
  privacy: '/privacy',
  terms: '/terms',
} as const

export type MarketingPage = keyof typeof MARKETING_PATHS

/**
 * Build per-page metadata for a marketing route: title, description, canonical,
 * and OpenGraph/Twitter cards with a generated OG image. `metadataBase` is set
 * in the root layout, so relative URLs here resolve to absolute ones.
 */
export async function buildMarketingMetadata(page: MarketingPage): Promise<Metadata> {
  const t = await getTranslations('site')
  const brand = t('brand')
  const metaTitle = t(`meta.${page}.title`)
  const description = t(`meta.${page}.description`)
  const path = MARKETING_PATHS[page]
  const url = `${env.siteUrl()}${path}`

  const title = page === 'home' ? `${brand} — ${metaTitle}` : `${metaTitle} · ${brand}`
  const ogImage = `/og?title=${encodeURIComponent(metaTitle)}`

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'website',
      siteName: brand,
      title,
      description,
      url,
      locale: 'en',
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  }
}
