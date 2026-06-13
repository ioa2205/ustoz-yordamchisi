import { getTranslations } from 'next-intl/server'
import { MotionGroup, RevealItem, Reveal } from './Reveal'
import { Eyebrow } from './SectionHeading'
import { Atmosphere } from './Atmosphere'

const STAT_KEYS = ['s1', 's2', 's3', 's4'] as const
const QUOTE_KEYS = ['q1', 'q2', 'q3'] as const

/**
 * Proof (05). A Dusk panel (scoped `.dark`, always night) carrying clearly
 * placeholder pilot figures and three editorial pull-quotes on frosted tiles —
 * no fabricated institutions, no grayscale logo wall (§1). Cobalt light blooms
 * through the dark; the honest placeholder disclaimer stays.
 */
export async function ProofSection() {
  const t = await getTranslations('marketing')

  return (
    <section className="dark relative overflow-hidden bg-background text-foreground">
      <Atmosphere variant="dusk" />

      <div className="relative mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:py-28">
        <Reveal>
          <Eyebrow>{t('home.proof.marker')}</Eyebrow>
        </Reveal>

        <Reveal y={16}>
          <h2 className="mt-8 max-w-[18ch] text-balance font-serif text-3xl leading-[1.08] tracking-[-0.02em] text-foreground sm:text-[2.85rem]">
            {t('home.proof.title')}
          </h2>
          <p className="mt-5 max-w-[50ch] text-pretty text-lg leading-relaxed text-muted-foreground">
            {t('home.proof.body')}
          </p>
        </Reveal>

        <MotionGroup className="mt-14 grid grid-cols-2 gap-4 sm:grid-cols-4" stagger={0.06}>
          {STAT_KEYS.map((key) => (
            <RevealItem key={key}>
              <div className="h-full rounded-2xl border border-foreground/10 bg-foreground/[0.04] px-5 py-7">
                <p className="font-serif text-4xl tracking-tight text-foreground sm:text-5xl">
                  {t(`home.proof.stats.${key}.value`)}
                </p>
                <p className="mt-2 text-sm leading-snug text-muted-foreground">
                  {t(`home.proof.stats.${key}.label`)}
                </p>
              </div>
            </RevealItem>
          ))}
        </MotionGroup>

        <MotionGroup className="mt-6 grid gap-4 md:grid-cols-3" stagger={0.08}>
          {QUOTE_KEYS.map((key) => (
            <RevealItem key={key}>
              <figure className="flex h-full flex-col rounded-2xl border border-foreground/10 bg-foreground/[0.04] px-6 py-7">
                <blockquote className="flex-1 text-pretty font-serif text-lg leading-snug text-foreground">
                  “{t(`home.proof.quotes.${key}.quote`)}”
                </blockquote>
                <figcaption className="mt-6 border-t border-foreground/10 pt-4">
                  <span className="block text-sm font-semibold text-foreground">
                    {t(`home.proof.quotes.${key}.author`)}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {t(`home.proof.quotes.${key}.role`)}
                  </span>
                </figcaption>
              </figure>
            </RevealItem>
          ))}
        </MotionGroup>

        <p className="mt-8 font-mono text-[0.7rem] uppercase tracking-[0.16em] text-muted-foreground/70">
          {t('home.proof.disclaimer')}
        </p>
      </div>
    </section>
  )
}
