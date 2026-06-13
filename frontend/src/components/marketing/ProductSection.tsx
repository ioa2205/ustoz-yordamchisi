import type { ComponentType } from 'react'
import { getTranslations } from 'next-intl/server'
import { cx } from './cx'
import { MotionGroup, RevealItem, Reveal } from './Reveal'
import { SectionHeading, Eyebrow, type EyebrowTone } from './SectionHeading'
import { AiBadge } from './AiBadge'
import { GradebookArtifact, LessonPlanArtifact, ScribeArtifact } from './artifacts'

const POINT_KEYS = ['a', 'b', 'c'] as const

const ROWS: {
  key: 'copilot' | 'gradebook' | 'scribe'
  Artifact: ComponentType
  tone: EyebrowTone
  /** Generative surfaces wear the one coral note; the gradebook stays cobalt. */
  generative: boolean
}[] = [
  { key: 'copilot', Artifact: LessonPlanArtifact, tone: 'ai', generative: true },
  { key: 'gradebook', Artifact: GradebookArtifact, tone: 'accent', generative: false },
  { key: 'scribe', Artifact: ScribeArtifact, tone: 'ai', generative: true },
]

/**
 * What it does — the deep dives (03). Three alternating editorial rows pairing a
 * real typeset artifact with marginalia copy. Coral marks only the generative
 * tools (Copilot, ClassScribe); the gradebook is structural cobalt. Artifacts
 * stay warm paper — glass is rationed to the hero, bento and finale.
 */
export async function ProductSection() {
  const t = await getTranslations('marketing')

  return (
    <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
      <Reveal>
        <SectionHeading
          eyebrow={t('home.product.marker')}
          title={t('home.product.title')}
          subtitle={t('home.product.subtitle')}
        />
      </Reveal>

      <div className="mt-16 space-y-20 lg:space-y-28">
        {ROWS.map(({ key, Artifact, tone, generative }, index) => {
          const reverse = index % 2 === 1
          const marker = tone === 'ai' ? 'bg-ai' : 'bg-accent'
          return (
            <MotionGroup
              key={key}
              className="grid items-center gap-x-14 gap-y-10 lg:grid-cols-2"
              stagger={0.08}
            >
              <RevealItem className={reverse ? 'lg:order-2' : ''}>
                <Eyebrow tone={tone}>{t(`home.product.items.${key}.name`)}</Eyebrow>
                <h3 className="mt-4 max-w-[16ch] text-balance font-serif text-2xl leading-tight tracking-[-0.015em] text-foreground sm:text-[2rem]">
                  {t(`home.product.items.${key}.heading`)}
                </h3>
                <p className="mt-5 max-w-[48ch] text-pretty leading-relaxed text-muted-foreground">
                  {t(`home.product.items.${key}.body`)}
                </p>
                <ul className="mt-7 space-y-3 border-t border-border pt-6">
                  {POINT_KEYS.map((point) => (
                    <li key={point} className="flex gap-3 text-[0.95rem] leading-snug text-foreground">
                      <span aria-hidden className={cx('mt-2.5 h-px w-4 shrink-0', marker)} />
                      <span>{t(`home.product.items.${key}.points.${point}`)}</span>
                    </li>
                  ))}
                </ul>
              </RevealItem>

              <RevealItem className={reverse ? 'lg:order-1' : ''}>
                <div className="relative mx-auto max-w-md">
                  <Artifact />
                  {generative ? <AiBadge className="absolute -right-3 -top-3" /> : null}
                </div>
              </RevealItem>
            </MotionGroup>
          )
        })}
      </div>
    </section>
  )
}
