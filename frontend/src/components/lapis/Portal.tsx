import Link from 'next/link'
import { buildField, starPath } from './girih'

/**
 * PORTAL — the opening movement (doc S9.1).
 *
 * A madrasa is entered through a pishtaq: a deep, shadowed arch that frames the
 * sunlit courtyard behind it. So the hero is a lapis plane in BOTH themes — you
 * always enter through the shadow — and the page opens into plaster or night
 * below it. That is why light and dark diverge below the fold rather than here.
 *
 * Because the fill is constant across themes, type on it uses `--on-lapis`
 * (parchment in both) rather than the theme's `--ink-hi`, which is deep lapis
 * ink in Kunduz and would vanish against the ground.
 *
 * Deliberately absent: the eyebrow pill, the floating product screenshot in a
 * bordered card, the green checkmark, the filled-plus-ghost button pair. The
 * product does not appear beside the headline; it appears in the next movement,
 * where it *becomes* the pattern.
 */

const field = buildField(3, 5, 40)

export function Portal({
  titleLead,
  titleTail,
  body,
  ctaPrimary,
  ctaSecondary,
  meta,
}: {
  titleLead: string
  /** Set in Cormorant italic — inscription use 1 of 3 (doc S5.1). */
  titleTail: string
  body: string
  ctaPrimary: string
  ctaSecondary: string
  meta: string
}) {
  return (
    <section className="relative isolate overflow-hidden bg-[hsl(var(--lapis))]">
      {/* The girih field holds the right flank and fades toward the type — it
          is the pattern waiting, not a backdrop competing. It does not resolve
          here; that happens in the next movement. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 -z-10 hidden w-[46%] md:block"
        style={{
          maskImage: 'linear-gradient(to right, transparent, black 42%)',
          WebkitMaskImage: 'linear-gradient(to right, transparent, black 42%)',
        }}
      >
        <svg
          viewBox={`0 0 ${field.width} ${field.height}`}
          preserveAspectRatio="xMidYMid slice"
          focusable="false"
          className="size-full opacity-[0.28]"
        >
          <g stroke="hsl(var(--gold))" fill="none" strokeWidth={1.4} strokeLinecap="round">
            {field.straps.map((s, i) => (
              <line key={`s${i}`} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} opacity={0.5} />
            ))}
            {field.stars.map((star, i) => (
              <path
                key={`p${i}`}
                d={starPath(0, 0, star.r)}
                transform={`translate(${star.cx} ${star.cy}) rotate(${star.rotation})`}
              />
            ))}
          </g>
        </svg>
      </div>

      <div className="mx-auto max-w-6xl px-5 py-28 sm:px-8 sm:py-32 lg:py-40">
        <div className="max-w-[38rem]">
          <h1 className="display-hero text-balance text-[hsl(var(--on-lapis))]">
            {titleLead}
          </h1>

          <p className="inscription mt-7 text-[hsl(var(--gold-lit))]">{titleTail}</p>

          {/* One gold strap. It underlines; it never encloses (doc S6.1). */}
          <span aria-hidden className="mt-11 block h-px w-24 bg-[hsl(var(--gold))]" />

          <p className="prose-measure mt-11 text-lg text-[hsl(var(--on-lapis-dim))]">
            {body}
          </p>

          <div className="mt-11 flex flex-wrap items-center gap-x-9 gap-y-5">
            <Link
              href="/register"
              className="gold-leaf-surface px-8 py-4 text-sm font-semibold tracking-wide"
            >
              {ctaPrimary}
            </Link>
            <Link
              href="#week"
              className="text-sm font-semibold text-[hsl(var(--on-lapis))] underline decoration-[hsl(var(--gold))] decoration-2 underline-offset-[6px] transition-colors duration-150 hover:text-[hsl(var(--gold-lit))]"
            >
              {ctaSecondary}
            </Link>
          </div>

          <p className="data mt-14 text-[hsl(var(--on-lapis-dim))]">{meta}</p>
        </div>
      </div>
    </section>
  )
}
