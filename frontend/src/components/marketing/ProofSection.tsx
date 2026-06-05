import { getTranslations } from 'next-intl/server'
import { Reveal } from './Reveal'

const STAT_KEYS = ['s1', 's2', 's3', 's4'] as const
const QUOTE_KEYS = ['q1', 'q2', 'q3'] as const

/**
 * Proof (05). A full-bleed inverted "ink spread" — dark panel in light theme,
 * light panel in dark theme — carrying clearly-placeholder pilot figures and
 * three editorial pull-quotes. No fabricated institutions, no logo wall.
 */
export async function ProofSection() {
  const t = await getTranslations('marketing')

  return (
    <section className="bg-primary text-primary-foreground">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
        {/* Inverted marker — tuned to the dark panel rather than the page tokens. */}
        <div className="border-t border-primary-foreground/15 pt-5">
          <div className="flex items-baseline gap-4 font-mono text-[0.7rem] uppercase tracking-[0.28em]">
            <span className="text-accent-300">05</span>
            <span className="text-primary-foreground/55">{t('home.proof.marker')}</span>
          </div>
        </div>

        <Reveal y={16}>
          <h2 className="mt-10 max-w-[18ch] text-balance font-serif text-3xl leading-[1.08] tracking-[-0.015em] sm:text-[2.75rem]">
            {t('home.proof.title')}
          </h2>
          <p className="mt-5 max-w-[50ch] text-pretty text-lg leading-relaxed text-primary-foreground/70">
            {t('home.proof.body')}
          </p>
        </Reveal>

        <dl className="mt-14 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-primary-foreground/15 bg-primary-foreground/15 sm:grid-cols-4">
          {STAT_KEYS.map((key, i) => (
            <Reveal key={key} delay={0.05 * i}>
              <div className="h-full bg-primary px-5 py-7">
                <dd className="font-serif text-4xl tracking-tight sm:text-5xl">
                  {t(`home.proof.stats.${key}.value`)}
                </dd>
                <dt className="mt-2 text-sm leading-snug text-primary-foreground/65">
                  {t(`home.proof.stats.${key}.label`)}
                </dt>
              </div>
            </Reveal>
          ))}
        </dl>

        <div className="mt-16 grid gap-px overflow-hidden rounded-2xl border border-primary-foreground/15 bg-primary-foreground/15 md:grid-cols-3">
          {QUOTE_KEYS.map((key, i) => (
            <Reveal key={key} delay={0.06 * i}>
              <figure className="flex h-full flex-col bg-primary px-6 py-7">
                <blockquote className="flex-1 text-pretty font-serif text-lg leading-snug text-primary-foreground/90">
                  “{t(`home.proof.quotes.${key}.quote`)}”
                </blockquote>
                <figcaption className="mt-6 border-t border-primary-foreground/15 pt-4">
                  <span className="block text-sm font-semibold text-primary-foreground">
                    {t(`home.proof.quotes.${key}.author`)}
                  </span>
                  <span className="block text-sm text-primary-foreground/60">
                    {t(`home.proof.quotes.${key}.role`)}
                  </span>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>

        <p className="mt-8 font-mono text-[0.7rem] uppercase tracking-[0.16em] text-primary-foreground/45">
          {t('home.proof.disclaimer')}
        </p>
      </div>
    </section>
  )
}
