import type { MetadataRoute } from 'next'
import { env } from '@/lib/env'
import { MARKETING_PATHS } from '@/lib/marketing/seo'

export default function sitemap(): MetadataRoute.Sitemap {
  const site = env.siteUrl()
  const lastModified = new Date()

  return Object.values(MARKETING_PATHS).map((path) => ({
    url: `${site}${path}`,
    lastModified,
    changeFrequency: 'monthly',
    priority: path === '/' ? 1 : 0.7,
  }))
}
