import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { ArrowRight } from 'lucide-react'
import { Reveal } from './Reveal'
import { SectionMarker } from './editorial'

/**
 * The closing invitation (06). Deliberately quiet — no loud gradient box. A
 * large serif statement on the cream canvas, one confident CTA, framed by the
 * same hairline rules the rest of the page uses.
 */
export async function ClosingInvitation() {
  const t = await getTranslations('marketing')

  return (
    <section className="mx-auto max-w-6xl px-4 pb-28 pt-20 sm:px-6 lg:pt-24">
      <Reveal>
        <SectionMarker index="06" label={t('home.closing.marker')} />
      </Reveal>

      <div className="mt-12 grid gap-x-14 gap-y-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
        <Reveal y={18}>
          <h2 className="max-w-[16ch] text-balance font-serif text-4xl leading-[1.05] tracking-[-0.02em] text-foreground sm:text-5xl lg:text-[3.5rem]">
            {t.rich('home.closing.title', {
              em: (chunks) => <em className="font-normal italic text-accent">{chunks}</em>,
            })}
          </h2>
        </Reveal>

        <div className="lg:pb-2">
          <Reveal y={16} delay={0.08}>
            <p className="max-w-[44ch] text-pretty text-lg leading-relaxed text-muted-foreground">
              {t('home.closing.body')}
            </p>
          </Reveal>
          <Reveal y={16} delay={0.14}>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/register"
                className="group inline-flex items-center justify-center gap-2 rounded-md bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground shadow-[var(--shadow-panel)] transition-colors hover:bg-accent-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                {t('home.closing.ctaPrimary')}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center justify-center gap-2 px-2 py-3 text-sm font-semibold text-foreground underline-offset-4 transition-colors hover:text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-md"
              >
                {t('home.closing.ctaSecondary')}
              </Link>
            </div>
          </Reveal>
          <Reveal y={12} delay={0.2}>
            <p className="mt-7 font-mono text-xs uppercase tracking-[0.16em] text-muted-foreground">
              {t('home.closing.note')}
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
