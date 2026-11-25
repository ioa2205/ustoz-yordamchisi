'use client'

import { useTranslations } from 'next-intl'
import { Copy, MoreHorizontal, Trash2 } from 'lucide-react'
import { IconButton, Menu, MenuGap, MenuItem, useConfirm } from '@/components/desk'

export function DocMoreMenu({
  title,
  onDelete,
  onDuplicate,
  duplicating,
}: {
  title: string
  onDelete: () => void
  onDuplicate?: (() => void) | undefined
  duplicating?: boolean | undefined
}) {
  const t = useTranslations('app.docs')
  const confirm = useConfirm()

  async function handleDelete() {
    const ok = await confirm({
      title: t('deleteTitle', { title: title.trim() || t('untitled') }),
      body: t('deleteBody'),
      confirmLabel: t('deleteConfirm'),
      cancelLabel: t('deleteCancel'),
      tone: 'danger',
    })
    if (ok) onDelete()
  }

  return (
    <Menu
      trigger={
        <IconButton
          size="sm"
          tone="quiet"
          label={t('moreActions')}
          icon={<MoreHorizontal size={18} strokeWidth={1.75} />}
        />
      }
    >
      {onDuplicate ? (
        <>
          <MenuItem
            icon={<Copy size={16} strokeWidth={1.75} aria-hidden="true" />}
            disabled={Boolean(duplicating)}
            onSelect={onDuplicate}
          >
            {t('duplicate')}
          </MenuItem>
          <MenuGap />
        </>
      ) : null}
      <MenuItem
        tone="danger"
        icon={<Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />}
        onSelect={() => void handleDelete()}
      >
        {t('delete')}
      </MenuItem>
    </Menu>
  )
}
