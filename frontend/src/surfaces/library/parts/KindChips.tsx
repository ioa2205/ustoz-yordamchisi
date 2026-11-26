'use client'

import { useTranslations } from 'next-intl'
import { Segmented } from '@/components/desk/Segmented'
import { DOC_KIND_ORDER, type ShelfKindFilter } from '../library-model'

export function KindChips({
  value,
  onChange,
}: {
  value: ShelfKindFilter
  onChange: (next: ShelfKindFilter) => void
}) {
  const t = useTranslations('app.library')
  const options: Array<{ value: ShelfKindFilter; label: string }> = [
    { value: 'all', label: t('kinds.all') },
    ...DOC_KIND_ORDER.map((kind) => ({
      value: kind,
      label: t(`kinds.${kind}`),
    })),
  ]

  return (
    <Segmented
      label={t('kindLabel')}
      value={value}
      onChange={onChange}
      options={options}
      className="yd-shelf-kinds"
    />
  )
}
