'use client'

import type { CSSProperties } from 'react'
import { cx } from '@/components/ua'
import { SLIDE_THEMES, type SlideThemeId } from './themes'

export interface SlideShape {
  title?: string
  bullets?: string[]
  body?: string
  notes?: string
  imageUrl?: string | null
}

export interface SlidePreviewProps {
  slide: SlideShape
  themeId: SlideThemeId
  /** A small thumbnail: the same slide, scaled type. */
  thumbnail?: boolean
  className?: string
}

/**
 * One slide, drawn in its theme's colours (scoped to this element, so the
 * slide never borrows the app's own palette). Always 16:9.
 */
export function SlidePreview({ slide, themeId, thumbnail, className }: SlidePreviewProps) {
  const theme = SLIDE_THEMES[themeId] ?? SLIDE_THEMES.ocean
  const bullets = slide.bullets ?? []
  return (
    <div
      className={cx('ua-slide', className)}
      data-thumb={thumbnail ? '' : undefined}
      style={{ ...theme.vars } as CSSProperties}
    >
      {slide.title ? <h3 className="ua-slide-title">{slide.title}</h3> : null}
      <div className="ua-slide-body">
        {bullets.length > 0 ? (
          <ul>
            {(thumbnail ? bullets.slice(0, 4) : bullets).map((bullet, index) => (
              <li key={index}>{bullet}</li>
            ))}
          </ul>
        ) : slide.body ? (
          <p>{slide.body}</p>
        ) : null}
      </div>
      {slide.imageUrl && !thumbnail ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="ua-slide-img" src={slide.imageUrl} alt="" />
      ) : null}
    </div>
  )
}
