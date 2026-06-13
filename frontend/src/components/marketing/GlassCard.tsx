import type { ElementType, ReactNode } from 'react'
import { cx } from './cx'

/**
 * The one surface primitive for the marketing system, so the "one glass layer at
 * a time, always on a solid scrim" rule from tokens.css §2.4 is enforced in code
 * rather than remembered per-section.
 *
 *  • `paper`    — warm solid `--card` + hairline + soft elevation. The DEFAULT.
 *                 Most surfaces are paper; glass is rationed (DESIGN_GUIDE §9).
 *  • `glass`    — liquid glass catching a cobalt gleam. Reserve for the few
 *                 "catching the returning light" moments (hero artifact, finale).
 *  • `glass-ai` — the SINGLE code path that introduces coral: a glass card with a
 *                 warm "AI sunrise" along its top edge. Use ONLY on generative /
 *                 AI surfaces, never as generic decoration (the coral discipline).
 *
 * Glass already degrades to a solid surface where `backdrop-filter` is
 * unsupported or `prefers-reduced-transparency` is set (handled in tokens.css),
 * so it never breaks legibility.
 */

export type GlassVariant = 'paper' | 'glass' | 'glass-ai'

const VARIANT: Record<GlassVariant, string> = {
  paper: 'border border-border bg-card shadow-[var(--shadow-soft)]',
  glass: 'glass',
  'glass-ai': 'glass',
}

export function GlassCard({
  variant = 'paper',
  as: Tag = 'div',
  className,
  children,
  ...rest
}: {
  variant?: GlassVariant
  as?: ElementType
  className?: string
  children?: ReactNode
} & Record<string, unknown>) {
  return (
    <Tag
      className={cx('relative overflow-hidden rounded-2xl', VARIANT[variant], className)}
      {...rest}
    >
      {variant === 'glass-ai' ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-px h-28 bg-[radial-gradient(120%_90%_at_50%_0%,hsl(var(--ai)/0.22),transparent_70%)]"
        />
      ) : null}
      {variant !== 'paper' ? (
        // A faint cobalt specular kiss along the top edge sells the "glass" read
        // (a sliver of caught light) without a second glass layer.
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-foreground/15 to-transparent"
        />
      ) : null}
      {children}
    </Tag>
  )
}
