import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { Button } from '@app/ui'
import { routes } from '@/lib/routes'

/**
 * App-wide 404. Next renders this for any unmatched URL and any `notFound()`
 * thrown outside the admin segment (which has its own cooler not-found). It
 * lives under the root layout, so it inherits the Daylight canvas, fonts and
 * intl context. Editorial, warm, and routes the teacher back to their
 * dashboard.
 */
export default async function NotFound() {
  const t = await getTranslations('common.notFound')
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-5 px-6 py-16 text-center">
      <p className="font-display text-7xl font-medium leading-none text-muted-foreground/40">404</p>
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-medium tracking-[-0.015em]">{t('title')}</h1>
        <p className="mx-auto max-w-sm text-pretty text-sm leading-relaxed text-muted-foreground">
          {t('description')}
        </p>
      </div>
      <Button asChild>
        <Link href={routes.today()}>{t('cta')}</Link>
      </Button>
    </main>
  )
}
