'use client'

import { useTranslations } from 'next-intl'
import { NotebookPen } from 'lucide-react'
import { EmptyState } from '@app/ui'

/** Navigable placeholder for classroom-workspace tabs not yet implemented. */
export function TabPlaceholder({ tabKey }: { tabKey: string }) {
  const tabs = useTranslations('classroom.tabs')
  const tc = useTranslations('classroom.common')
  return (
    <div className="pt-4">
      <EmptyState icon={<NotebookPen className="size-5" />} title={tabs(tabKey)} description={tc('comingSoon')} />
    </div>
  )
}
