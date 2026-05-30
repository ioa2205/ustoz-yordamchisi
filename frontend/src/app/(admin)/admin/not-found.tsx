import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { Button } from '@app/ui'

export default async function AdminNotFound() {
  const t = await getTranslations('admin')
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-5xl font-bold text-red-600">404</p>
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">{t('notFound.title')}</h1>
        <p className="max-w-md text-sm text-muted-foreground">{t('notFound.description')}</p>
      </div>
      <Button asChild>
        <Link href="/admin/overview">{t('notFound.cta')}</Link>
      </Button>
    </div>
  )
}
