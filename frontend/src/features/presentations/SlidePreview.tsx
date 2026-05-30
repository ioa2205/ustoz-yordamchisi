'use client'

import { cn } from '@app/ui'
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
  /** Whether to render as a small thumbnail. Switches typography down. */
  thumbnail?: boolean
  className?: string
}

/**
 * Renders a slide using theme CSS variables scoped to this element only.
 * The legacy [tasks/todo.md] called out the missing 16:9 lock on the
 * thumbnail rail — `aspect-video` (Tailwind's `aspect-ratio: 16/9`)
 * enforces it here regardless of container width.
 */
export function SlidePreview({ slide, themeId, thumbnail, className }: SlidePreviewProps) {
  const theme = SLIDE_THEMES[themeId] ?? SLIDE_THEMES.ocean
  return (
    <div
      className={cn(
        'aspect-video w-full overflow-hidden rounded-md border shadow-sm',
        className,
      )}
      style={{
        ...theme.vars,
        backgroundColor: 'var(--slide-bg)',
        color: 'var(--slide-fg)',
      } as React.CSSProperties}
    >
      <div className="flex h-full flex-col p-[6%]">
        {slide.title ? (
          <h3
            className={cn(
              'font-semibold tracking-tight',
              thumbnail ? 'truncate text-[10px]' : 'truncate text-2xl',
            )}
            style={{ color: 'var(--slide-accent)' }}
          >
            {slide.title}
          </h3>
        ) : null}

        <div className={cn('mt-2 flex-1 overflow-hidden', thumbnail && 'mt-1')}>
          {slide.bullets && slide.bullets.length > 0 ? (
            <ul
              className={cn(
                'list-disc space-y-1 pl-5',
                thumbnail ? 'text-[7px] leading-tight' : 'text-base',
              )}
            >
              {(thumbnail ? slide.bullets.slice(0, 4) : slide.bullets).map((b, i) => (
                <li key={i} className="line-clamp-1" style={{ color: 'var(--slide-muted)' }}>
                  {b}
                </li>
              ))}
            </ul>
          ) : slide.body ? (
            <p
              className={cn(
                'whitespace-pre-wrap',
                thumbnail ? 'line-clamp-3 text-[7px] leading-tight' : 'text-base',
              )}
              style={{ color: 'var(--slide-muted)' }}
            >
              {slide.body}
            </p>
          ) : null}
        </div>

        {slide.imageUrl ? (
          <div className={cn('mt-2 overflow-hidden rounded', thumbnail && 'mt-1')}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={slide.imageUrl}
              alt=""
              className={cn(
                'w-full object-cover',
                thumbnail ? 'h-6' : 'max-h-32',
              )}
            />
          </div>
        ) : null}
      </div>
    </div>
  )
}
