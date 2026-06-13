import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { ArrowRight } from 'lucide-react'
import { cx } from './cx'
import { Reveal } from './Reveal'
import { Atmosphere } from './Atmosphere'
import { Eyebrow } from './SectionHeading'

/**
 * Pricing peek — a single confident statement plus three price chips, NOT a
 * comparison table (§1 subversion; the full matrix lives on /pricing). Pro is
 * the one cobalt chip. Keeps the honest "payments aren't live yet" voice.
 */

const TIERS = [
  { key: 'free', highlighted: false },
  { key: 'pro', highlighted: true },
  { key: 'school', highlighted: false },
] as const

export async function PricingPeek() {
  const t = await getTranslations('marketing')

  return (
    <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
      <Reveal>
        <div className="relative overflow-hidden rounded-[2rem] border border-border bg-card px-6 py-14 text-center shadow-[var(--shadow-soft)] sm:px-12">
          <Atmosphere variant="soft" grain={false} />
          <div className="relative mx-auto max-w-2xl">
            <Eyebrow>{t('home.pricingPeek.marker')}</Eyebrow>
            <h2 className="mt-5 text-balance font-serif text-3xl leading-[1.08] tracking-[-0.02em] text-foreground sm:text-[2.5rem]">
              {t('home.pricingPeek.title')}
            </h2>
            <p className="mx-auto mt-5 max-w-[46ch] text-pretty text-lg leading-relaxed text-muted-foreground">
              {t('home.pricingPeek.body')}
            </p>

            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              {TIERS.map((tier) => (
                <span
                  key={tier.key}
                  className={cx(
                    'inline-flex items-baseline gap-2 rounded-full border px-4 py-2',
                    tier.highlighted
                      ? 'border-transparent bg-primary text-primary-foreground shadow-[var(--shadow-panel)]'
                      : 'border-border bg-background text-foreground',
                  )}
                >
                  <span className="text-sm font-semibold">{t(`pricingPage.tiers.${tier.key}.name`)}</span>
                  <span
                    className={cx(
                      'font-mono text-sm',
                      tier.highlighted ? 'text-primary-foreground' : 'text-muted-foreground',
                    )}
                  >
                    {t(`pricingPage.tiers.${tier.key}.price`)}
                  </span>
                </span>
              ))}
            </div>

            <div className="mt-9">
              <Link
                href="/pricing"
                className="group inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-panel)] transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                {t('home.pricingPeek.cta')}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </div>

            <p className="mt-6 font-mono text-[0.7rem] uppercase tracking-[0.16em] text-muted-foreground">
              {t('home.pricingPeek.note')}
            </p>
          </div>
        </div>
      </Reveal>
    </section>
  )
}
