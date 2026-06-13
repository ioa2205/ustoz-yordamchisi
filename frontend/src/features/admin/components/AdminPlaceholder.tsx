'use client'

import { Construction } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Reveal } from '@/lib/motion'
import { AdminPageHeader } from './AdminPageHeader'

/**
 * Stub for admin sections not yet built in this slice. Keeps the sidebar fully
 * navigable; each is replaced by its real page in a later step. `section` maps
 * to the `admin.nav.<section>` label.
 */
export function AdminPlaceholder({ section }: { section: string }) {
  const t = useTranslations('admin')
  return (
    <div className="space-y-6 p-4 sm:p-6">
      <Reveal>
        <AdminPageHeader title={t(`nav.${section}`)} />
      </Reveal>
      <div className="mt-6 flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-secondary/30 py-16 text-center">
        <Construction className="size-9 text-muted-foreground" aria-hidden />
        <p className="max-w-md text-sm text-muted-foreground">{t('placeholder.body')}</p>
      </div>
    </div>
  )
}
