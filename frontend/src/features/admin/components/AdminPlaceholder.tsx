'use client'

import { Construction } from 'lucide-react'
import { useTranslations } from 'next-intl'

/**
 * Stub for admin sections not yet built in this slice (audit, permissions,
 * flags, content, AI, ops, GDPR, saved views). Keeps the sidebar fully
 * navigable; each is replaced by its real page in a later step. `section` maps
 * to the `admin.nav.<section>` label.
 */
export function AdminPlaceholder({ section }: { section: string }) {
  const t = useTranslations('admin')
  return (
    <div className="p-6">
      <h1 className="text-2xl font-semibold tracking-tight">{t(`nav.${section}`)}</h1>
      <div className="mt-10 flex flex-col items-center justify-center gap-3 text-center">
        <Construction className="size-10 text-muted-foreground" aria-hidden />
        <p className="max-w-md text-sm text-muted-foreground">{t('placeholder.body')}</p>
      </div>
    </div>
  )
}
