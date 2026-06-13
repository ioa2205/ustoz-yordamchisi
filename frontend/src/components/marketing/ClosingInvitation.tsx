import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { ArrowRight } from 'lucide-react'
import { Reveal } from './Reveal'
import { Atmosphere } from './Atmosphere'
import { Eyebrow } from './SectionHeading'

/**
 * The closing invitation (06) — daylight returns. The page's one luminous
 * climax: a strong liquid-glass panel lit from within by a cobalt bloom, the
 * largest serif statement on the page, one confident cobalt CTA. The deliberate
 * flatness of the old version is reversed on purpose — the finale is where the
 * light comes back.
 */
export async function ClosingInvitation() {
  const t = await getTranslations('marketing')

  return (
    <section className="mx-auto max-w-6xl px-4 pb-28 pt-12 sm:px-6">
      <Reveal y={20}>
        <div className="relative overflow-hidden rounded-[2.25rem] glass-strong px-6 py-16 text-center sm:px-12 sm:py-20">
          <Atmosphere variant="hero" grain={false} />
          <div className="relative mx-auto max-w-2xl">
            <Eyebrow>{t('home.closing.marker')}</Eyebrow>
            <h2 className="mt-6 text-balance font-serif text-4xl leading-[1.04] tracking-[-0.03em] text-foreground sm:text-5xl lg:text-[3.5rem]">
              {t.rich('home.closing.title', {
                em: (chunks) => <em className="font-normal italic text-accent">{chunks}</em>,
              })}
            </h2>
            <p className="mx-auto mt-6 max-w-[44ch] text-pretty text-lg leading-relaxed text-muted-foreground">
              {t('home.closing.body')}
            </p>
            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/register"
                className="group inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-panel)] transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                {t('home.closing.ctaPrimary')}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center justify-center rounded-full border border-border bg-background/40 px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                {t('home.closing.ctaSecondary')}
              </Link>
            </div>
            <p className="mt-7 font-mono text-xs uppercase tracking-[0.16em] text-muted-foreground">
              {t('home.closing.note')}
            </p>
          </div>
        </div>
      </Reveal>
    </section>
  )
}
