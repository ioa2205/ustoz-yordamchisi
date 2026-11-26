'use client'

import { ExternalLink, MoreHorizontal, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Menu, MenuGap, MenuItem, MenuLink } from '@/components/desk/Menu'

export interface CoverCardMenuProps {
  moreLabel: string
  href: string
  onDelete: () => void
  defaultOpen?: boolean | undefined
}

export function CoverCardMenu({ moreLabel, href, onDelete, defaultOpen }: CoverCardMenuProps) {
  const t = useTranslations('app')

  return (
    <Menu
      defaultOpen={defaultOpen}
      trigger={
        <button type="button" className="yd-shelf-more" aria-label={moreLabel}>
          <MoreHorizontal size={17} strokeWidth={1.75} aria-hidden="true" />
        </button>
      }
    >
      <MenuLink
        href={href}
        icon={<ExternalLink size={16} strokeWidth={1.75} aria-hidden="true" />}
      >
        {t('library.menu.open')}
      </MenuLink>
      <MenuGap />
      <MenuItem
        tone="danger"
        icon={<Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />}
        onSelect={onDelete}
      >
        {t('common.delete')}
      </MenuItem>
    </Menu>
  )
}
