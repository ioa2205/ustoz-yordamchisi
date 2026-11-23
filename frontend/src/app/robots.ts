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
        // /app/, never /app: rules match by prefix and /app would also block /apple-touch-icon.png.
        disallow: ['/admin', '/app/', '/onboarding', '/reset-password', '/verify-email', '/api/', '/auth/'],
      },
    ],
    sitemap: `${site}/sitemap.xml`,
    host: site,
  }
}
