import type { ComponentType } from 'react'
import { getTranslations } from 'next-intl/server'
import { Reveal } from './Reveal'
import { SectionMarker } from './editorial'
import { GradebookArtifact, LessonPlanArtifact, ScribeArtifact } from './artifacts'

const POINT_KEYS = ['a', 'b', 'c'] as const

const ROWS: { key: 'copilot' | 'gradebook' | 'scribe'; Artifact: ComponentType }[] = [
  { key: 'copilot', Artifact: LessonPlanArtifact },
  { key: 'gradebook', Artifact: GradebookArtifact },
  { key: 'scribe', Artifact: ScribeArtifact },
]

/**
 * What it does (03). Not a row of identical icon cards — three alternating
 * editorial rows, each pairing a real typeset artifact with marginalia copy.
 */
export async function ProductSection() {
  const t = await getTranslations('marketing')

  return (
    <section id="what-it-does" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
      <Reveal>
        <SectionMarker index="03" label={t('home.product.marker')} />
      </Reveal>

      <Reveal y={16}>
        <div className="mt-10 max-w-3xl">
          <h2 className="text-balance font-serif text-3xl leading-[1.08] tracking-[-0.015em] text-foreground sm:text-[2.75rem]">
            {t('home.product.title')}
          </h2>
          <p className="mt-5 max-w-[54ch] text-pretty text-lg leading-relaxed text-muted-foreground">
            {t('home.product.subtitle')}
          </p>
        </div>
      </Reveal>

      <div className="mt-16 space-y-20 lg:space-y-28">
        {ROWS.map(({ key, Artifact }, index) => {
          const reverse = index % 2 === 1
          return (
            <div
              key={key}
              className="grid items-center gap-x-14 gap-y-10 lg:grid-cols-2"
            >
              <Reveal y={18} className={reverse ? 'lg:order-2' : ''}>
                <p className="font-mono text-xs uppercase tracking-[0.22em] text-accent">
                  {t(`home.product.items.${key}.name`)}
                </p>
                <h3 className="mt-4 max-w-[16ch] text-balance font-serif text-2xl leading-tight tracking-[-0.01em] text-foreground sm:text-[2rem]">
                  {t(`home.product.items.${key}.heading`)}
                </h3>
                <p className="mt-5 max-w-[48ch] text-pretty leading-relaxed text-muted-foreground">
                  {t(`home.product.items.${key}.body`)}
                </p>
                <ul className="mt-7 space-y-3 border-t border-border pt-6">
                  {POINT_KEYS.map((point) => (
                    <li key={point} className="flex gap-3 text-[0.95rem] leading-snug text-foreground">
                      <span aria-hidden className="mt-2.5 h-px w-4 shrink-0 bg-accent" />
                      <span>{t(`home.product.items.${key}.points.${point}`)}</span>
                    </li>
                  ))}
                </ul>
              </Reveal>

              <Reveal y={22} delay={0.08} className={reverse ? 'lg:order-1' : ''}>
                <div className="mx-auto max-w-md">
                  <Artifact />
                </div>
              </Reveal>
            </div>
          )
        })}
      </div>
    </section>
  )
}
