import { getTranslations } from 'next-intl/server'
import { Reveal } from './Reveal'
import { SectionMarker } from './editorial'
import { TrilingualSpecimen } from './artifacts'

const POINT_KEYS = ['p1', 'p2', 'p3'] as const

/**
 * Why it fits Uzbek classrooms (04). Grounded in local reality — three
 * languages and two scripts, the national curriculum and the exams that matter,
 * and a real class of forty — with a trilingual specimen as the proof.
 */
export async function LocalSection() {
  const t = await getTranslations('marketing')

  return (
    <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
      <Reveal>
        <SectionMarker index="04" label={t('home.local.marker')} />
      </Reveal>

      <div className="mt-10 grid gap-x-14 gap-y-12 lg:grid-cols-[1fr_0.92fr] lg:items-start">
        <div>
          <Reveal y={16}>
            <h2 className="max-w-[15ch] text-balance font-serif text-3xl leading-[1.08] tracking-[-0.015em] text-foreground sm:text-[2.75rem]">
              {t.rich('home.local.title', {
                em: (chunks) => <em className="font-normal italic text-accent">{chunks}</em>,
              })}
            </h2>
          </Reveal>
          <Reveal y={16} delay={0.08}>
            <p className="mt-6 max-w-[50ch] text-pretty text-lg leading-relaxed text-muted-foreground">
              {t('home.local.body')}
            </p>
          </Reveal>

          <dl className="mt-10 space-y-px overflow-hidden rounded-2xl border border-border bg-border">
            {POINT_KEYS.map((key, i) => (
              <Reveal key={key} delay={0.06 * i}>
                <div className="bg-card px-5 py-5">
                  <dt className="flex items-baseline gap-3">
                    <span className="font-mono text-xs tabular-nums text-accent">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="font-semibold text-foreground">
                      {t(`home.local.points.${key}.lead`)}
                    </span>
                  </dt>
                  <dd className="mt-1.5 pl-8 text-[0.95rem] leading-snug text-muted-foreground">
                    {t(`home.local.points.${key}.text`)}
                  </dd>
                </div>
              </Reveal>
            ))}
          </dl>
        </div>

        <Reveal y={20} delay={0.1} className="lg:pt-2">
          <TrilingualSpecimen caption={t('home.local.specimenCaption')} />
        </Reveal>
      </div>
    </section>
  )
}
