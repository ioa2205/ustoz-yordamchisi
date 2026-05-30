import type { MetadataRoute } from 'next'
import { env } from '@/lib/env'

export default function robots(): MetadataRoute.Robots {
  const site = env.siteUrl()

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // Keep the authenticated app and API out of the index.
        disallow: ['/admin', '/dashboard', '/settings', '/api/', '/auth/'],
      },
    ],
    sitemap: `${site}/sitemap.xml`,
    host: site,
  }
}
