'use client'

import { Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/desk/Button'
import { PageHead } from '@/components/desk/PageHead'
import type { DocKind } from '@/lib/routes'

export function ShelfHeader({
  selectedKind,
  onCreate,
}: {
  selectedKind: DocKind | null
  onCreate: () => void
}) {
  const t = useTranslations('app')

  return (
    <PageHead
      title={t('library.title')}
      soft={selectedKind ? t(`library.kinds.${selectedKind}`) : t('library.softAll')}
      actions={
        <Button
          tone="primary"
          icon={<Plus size={18} strokeWidth={1.75} aria-hidden="true" />}
          onClick={onCreate}
        >
          {t('shell.new')}
        </Button>
      }
    />
  )
}
