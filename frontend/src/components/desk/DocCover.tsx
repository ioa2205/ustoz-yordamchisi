'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Star } from 'lucide-react'
import { cx } from '@/lib/cx'
import type { DocKind } from '@/lib/routes'
import { KindTag } from './Tags'

function Miniature({ kind }: { kind: DocKind }) {
  if (kind === 'lesson') {
    return (
      <div className="yd-doc-mini" aria-hidden="true">
        <span className="yd-doc-line" data-accent="ink" style={{ width: '58%' }} />
        <span className="yd-doc-line" style={{ width: '88%' }} />
        <span className="yd-doc-line" style={{ width: '72%' }} />
      </div>
    )
  }

  if (kind === 'slides') {
    return (
      <div className="yd-doc-mini" aria-hidden="true">
        <svg viewBox="0 0 120 34" width="100%" height="34" fill="none">
          <path
            d="M4 28 C 24 28, 34 8, 56 14 C 76 20, 92 6, 116 8"
            stroke="var(--yd-sky-mid)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle cx="56" cy="14" r="3" fill="var(--yd-sky-mid)" />
        </svg>
      </div>
    )
  }

  if (kind === 'quiz') {
    return (
      <div className="yd-doc-mini" aria-hidden="true">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: 'var(--yd-green)',
              flex: 'none',
            }}
          />
          <span className="yd-doc-line" data-accent="green" style={{ width: '64%' }} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: 'var(--yd-fill-2)',
              flex: 'none',
            }}
          />
          <span className="yd-doc-line" style={{ width: '78%' }} />
        </div>
      </div>
    )
  }

  return (
    <div className="yd-doc-mini" aria-hidden="true">
      <span className="yd-doc-line" data-accent="red" style={{ width: '48%' }} />
      <span className="yd-doc-line" style={{ width: '92%' }} />
      <span className="yd-doc-line" style={{ width: '66%' }} />
    </div>
  )
}

/** Library document cover with kind miniature, title, metadata and optional favourite toggle. */
export function DocCover({
  kind,
  kindLabel,
  title,
  href,
  meta,
  updatedAt,
  favorite = false,
  favoriteLabel,
  onToggleFavorite,
  badge,
  className,
}: {
  kind: DocKind
  kindLabel: string
  title: ReactNode
  href?: string | undefined
  meta?: ReactNode
  updatedAt?: ReactNode
  favorite?: boolean | undefined
  favoriteLabel?: string | undefined
  onToggleFavorite?: (() => void) | undefined
  badge?: ReactNode
  className?: string | undefined
}) {
  const reducedMotion = useReducedMotion()

  return (
    <article className={cx('yd-doc', className)} data-interactive={href ? '' : undefined}>
      <div className="yd-doc-art">
        <div className="yd-doc-art-top">
          <KindTag kind={kind} label={kindLabel} />
          {onToggleFavorite && favoriteLabel ? (
            <motion.button
              type="button"
              className="yd-doc-fav"
              aria-label={favoriteLabel}
              aria-pressed={favorite}
              onClick={onToggleFavorite}
              {...(reducedMotion ? {} : { whileTap: { scale: 0.88 } })}
              transition={{ type: 'spring', stiffness: 460, damping: 24 }}
            >
              <Star
                size={15}
                strokeWidth={1.75}
                fill={favorite ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
            </motion.button>
          ) : null}
        </div>
        <Miniature kind={kind} />
      </div>

      <div className="yd-doc-body">
        {href ? (
          <Link href={href} className="yd-doc-title">
            {title}
          </Link>
        ) : (
          <span className="yd-doc-title">{title}</span>
        )}
        <div className="yd-doc-meta">
          <span>
            {meta}
            {meta && updatedAt ? ' · ' : null}
            {updatedAt}
          </span>
          {badge}
        </div>
      </div>
    </article>
  )
}
