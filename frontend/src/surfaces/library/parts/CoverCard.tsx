'use client'

import { memo, useState, type ComponentType, type MouseEvent } from 'react'
import { MoreHorizontal, Star } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import type { LibrarySummary } from '@app/zod-schemas/library'
import { DocCover } from '@/components/desk/DocCover'
import { formatDayMonth } from '@/lib/dates'
import { kindFromLibraryType } from '@/lib/routes'
import { shelfItemHref } from '../library-model'
import type { CoverCardMenuProps } from './CoverCardMenu'

let cachedMenu: ComponentType<CoverCardMenuProps> | null = null
let pendingMenu: Promise<ComponentType<CoverCardMenuProps>> | null = null

function loadCoverCardMenu(): Promise<ComponentType<CoverCardMenuProps>> {
  if (cachedMenu) return Promise.resolve(cachedMenu)
  pendingMenu ??= import('./CoverCardMenu').then((mod) => {
    cachedMenu = mod.CoverCardMenu
    return mod.CoverCardMenu
  })
  return pendingMenu
}

export const CoverCard = memo(function CoverCard({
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
  const [MenuImpl, setMenuImpl] = useState<ComponentType<CoverCardMenuProps> | null>(
    () => cachedMenu,
  )
  const [openedByUser, setOpenedByUser] = useState(false)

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
  const moreLabel = t('library.menu.moreActions', { title })

  function toggleFavorite(event: MouseEvent<HTMLButtonElement>) {
    const star = event.currentTarget.querySelector('svg')
    onToggleFavorite(item)
    if (item.isFavorite || !star || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    // Load the spring on demand so the shelf and Today can paint without Motion.
    void import('framer-motion/dom')
      .then(({ animate }) => {
        if (star.isConnected) {
          animate(star, { scale: [1.18, 1] }, { type: 'spring', stiffness: 460, damping: 22 })
        }
      })
      .catch(() => {})
  }

  function openMenu() {
    setOpenedByUser(true)
    if (!MenuImpl) {
      void loadCoverCardMenu().then((Comp) => setMenuImpl(() => Comp))
    }
  }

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
        <button
          type="button"
          className="yd-shelf-fav"
          aria-label={favLabel}
          aria-pressed={item.isFavorite}
          onClick={toggleFavorite}
        >
          <Star
            size={16}
            strokeWidth={1.75}
            fill={item.isFavorite ? 'currentColor' : 'none'}
            aria-hidden="true"
          />
        </button>

        {MenuImpl ? (
          <MenuImpl
            moreLabel={moreLabel}
            href={href}
            onDelete={() => onDelete(item)}
            {...(openedByUser ? { defaultOpen: true } : {})}
          />
        ) : (
          <button
            type="button"
            className="yd-shelf-more"
            aria-label={moreLabel}
            aria-haspopup="menu"
            aria-expanded={false}
            onClick={openMenu}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                openMenu()
              }
            }}
          >
            <MoreHorizontal size={17} strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
})
