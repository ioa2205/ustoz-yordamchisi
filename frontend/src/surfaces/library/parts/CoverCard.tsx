'use client'

import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ExternalLink, MoreHorizontal, Star, Trash2 } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import type { LibrarySummary } from '@app/zod-schemas/library'
import { DocCover, Menu, MenuGap, MenuItem, MenuLink } from '@/components/desk'
import { formatDayMonth } from '@/lib/dates'
import { kindFromLibraryType } from '@/lib/routes'
import { shelfItemHref } from '../library-model'

export function CoverCard({
  item,
  onToggleFavorite,
  onDelete,
}: {
  item: LibrarySummary
  onToggleFavorite: (item: LibrarySummary) => void
  onDelete: (item: LibrarySummary) => void
}) {
  const t = useTranslations('app')
  const locale = useLocale()
  const reducedMotion = useReducedMotion()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const kind = kindFromLibraryType(item.type) ?? 'lesson'
  const kindLabel = t(`kit.kinds.${kind}`)
  const title = item.title.trim() || t('library.untitled')
  const href = shelfItemHref(item)
  const parsedDate = Date.parse(item.updatedAt)
  const updated = Number.isNaN(parsedDate) ? undefined : formatDayMonth(new Date(parsedDate), locale)
  const details = [
    item.subject.trim() || null,
    item.gradeLevel ? t('library.gradeOption', { grade: item.gradeLevel }) : null,
  ]
    .filter(Boolean)
    .join(' · ')

  const favLabel = `${item.isFavorite ? t('kit.favoriteRemove') : t('kit.favoriteAdd')}: ${title}`
  const animateMotion = mounted && !reducedMotion

  const metaNode = (
    <span className="yd-shelf-card-meta">
      <span className="yd-shelf-mobile-kind">{kindLabel}</span>
      {details ? (
        <>
          <span className="yd-shelf-mobile-sep" aria-hidden="true">
            {' · '}
          </span>
          <span>{details}</span>
        </>
      ) : null}
    </span>
  )

  return (
    <div className="yd-shelf-card" data-kind={kind}>
      <DocCover
        kind={kind}
        kindLabel={kindLabel}
        title={title}
        href={href}
        meta={metaNode}
        updatedAt={updated}
        className="yd-shelf-doc"
      />

      <div className="yd-shelf-card-actions">
        <motion.button
          type="button"
          className="yd-shelf-fav"
          aria-label={favLabel}
          aria-pressed={item.isFavorite}
          onClick={() => onToggleFavorite(item)}
          {...(animateMotion
            ? {
                whileTap: { scale: 0.84 },
                animate: { scale: item.isFavorite ? [1, 1.18, 1] : 1 },
              }
            : {})}
          transition={{ type: 'spring', stiffness: 460, damping: 22 }}
        >
          <Star
            size={16}
            strokeWidth={1.75}
            fill={item.isFavorite ? 'currentColor' : 'none'}
            aria-hidden="true"
          />
        </motion.button>

        <Menu
          trigger={
            <button
              type="button"
              className="yd-shelf-more"
              aria-label={t('library.menu.moreActions', { title })}
            >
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
            onSelect={() => onDelete(item)}
          >
            {t('common.delete')}
          </MenuItem>
        </Menu>
      </div>
    </div>
  )
}
