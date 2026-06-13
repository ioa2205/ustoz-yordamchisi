import { cx } from './cx'

/**
 * The "daylight" atmosphere — the texture layer of the marketing system
 * (DESIGN_GUIDE §9). Soft cobalt / coral light-blooms + a faint paper grain that
 * give every section depth without a single drop shadow. Pure CSS radial
 * gradients + one static SVG noise (NO backdrop-filter), so it paints instantly
 * and never costs scroll performance on low-end devices (§11).
 *
 * Decorative only — `aria-hidden`, `pointer-events-none`, absolutely filling its
 * `relative` parent. The cobalt / coral tokens auto-shift in dark mode; the whole
 * field also dims itself there (`dark:opacity-*`) so the warm Dusk canvas stays
 * deep and glass text keeps its contrast (§6, §12).
 *
 * Concept: light returns. Cobalt = the daylight sky (structure); coral = the AI
 * sunrise. Blooms are subtle and reasoned, never the banned startup gradient wash.
 */

export type AtmosphereVariant = 'hero' | 'soft' | 'dawn' | 'dusk'

// Each variant is a stack of soft radial gradients. Kept here (not Tailwind
// arbitrary classes) so the multi-stop blooms stay readable and tunable.
const BLOOM: Record<AtmosphereVariant, string> = {
  // Opening spread: cobalt sky upper-right, a low coral sunrise lower-left.
  hero:
    'radial-gradient(58% 52% at 82% -8%, hsl(var(--primary) / 0.18), transparent 68%),' +
    'radial-gradient(46% 46% at 2% 12%, hsl(var(--ai) / 0.12), transparent 70%),' +
    'radial-gradient(40% 60% at 50% 120%, hsl(var(--primary) / 0.08), transparent 72%)',
  // Quiet sections: one faint cobalt breath so the canvas is never dead-flat.
  soft: 'radial-gradient(50% 50% at 78% -10%, hsl(var(--primary) / 0.10), transparent 70%)',
  // The finale: a warm coral sunrise rising from the foot of the section.
  dawn:
    'radial-gradient(60% 70% at 50% 118%, hsl(var(--ai) / 0.20), transparent 70%),' +
    'radial-gradient(46% 46% at 88% -6%, hsl(var(--primary) / 0.14), transparent 70%)',
  // The "second shift" night panel (sits on a dark surface): a deep cobalt glow.
  dusk:
    'radial-gradient(55% 60% at 80% 0%, hsl(var(--primary) / 0.22), transparent 68%),' +
    'radial-gradient(50% 50% at 8% 100%, hsl(var(--ai) / 0.14), transparent 72%)',
}

// Genuine fractal noise (not a grid) — the same paper grain the AuthShell uses,
// so the whole product shares one texture. Sits at a whisper of opacity.
const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")"

export function Atmosphere({
  variant = 'soft',
  className,
  grain = true,
}: {
  variant?: AtmosphereVariant
  className?: string
  /** Drop the grain layer where a section already carries its own texture. */
  grain?: boolean
}) {
  return (
    <div
      aria-hidden
      className={cx('pointer-events-none absolute inset-0 overflow-hidden', className)}
    >
      <div
        className="absolute inset-0 dark:opacity-[0.72]"
        style={{ backgroundImage: BLOOM[variant] }}
      />
      {grain ? (
        <div
          className="absolute inset-0 opacity-[0.035] mix-blend-overlay dark:opacity-[0.025]"
          style={{ backgroundImage: GRAIN }}
        />
      ) : null}
    </div>
  )
}
