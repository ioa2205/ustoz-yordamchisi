import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { Reveal } from './Reveal'
import { Atmosphere } from './Atmosphere'

interface CtaBlockProps {
  title: string
  subtitle: string
  primaryHref: string
  primaryLabel: string
  secondaryHref?: string
  secondaryLabel?: string
}

/**
 * Shared closing CTA for the sub-pages — the same luminous liquid-glass finale
 * the home page ends on, so every marketing page closes on daylight. Cobalt CTA,
 * ghost secondary; coral never appears here (this isn't an AI surface).
 */
export function CtaBlock({
  title,
  subtitle,
  primaryHref,
  primaryLabel,
  secondaryHref,
  secondaryLabel,
}: CtaBlockProps) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
      <Reveal y={20}>
        <div className="relative overflow-hidden rounded-[2.25rem] glass-strong px-6 py-14 text-center sm:px-12 sm:py-16">
          <Atmosphere variant="hero" grain={false} />
          <div className="relative mx-auto max-w-2xl">
            <h2 className="text-balance font-serif text-3xl leading-[1.06] tracking-[-0.02em] text-foreground sm:text-[2.5rem]">
              {title}
            </h2>
            <p className="mx-auto mt-4 max-w-[44ch] text-pretty text-lg leading-relaxed text-muted-foreground">
              {subtitle}
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href={primaryHref}
                className="group inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-panel)] transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                {primaryLabel}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              {secondaryHref && secondaryLabel ? (
                <Link
                  href={secondaryHref}
                  className="inline-flex items-center justify-center rounded-full border border-border bg-background/40 px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  {secondaryLabel}
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  )
}
