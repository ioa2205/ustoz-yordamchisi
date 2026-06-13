import { getTranslations } from 'next-intl/server'
import { Reveal } from './Reveal'
import { SectionHeading } from './SectionHeading'
import { TrilingualSpecimen } from './artifacts'

const POINT_KEYS = ['p1', 'p2', 'p3'] as const

/**
 * Built for Uzbekistan (04) — the differentiator that keeps the page off the
 * generic shelf: three languages and two scripts, the national curriculum and
 * the exams that matter, and a real class of forty, with a trilingual specimen
 * as the proof.
 */
export async function LocalSection() {
  const t = await getTranslations('marketing')

  return (
    <section className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
      <div className="grid gap-x-14 gap-y-12 lg:grid-cols-[1fr_0.92fr] lg:items-start">
        <div>
          <Reveal>
            <SectionHeading
              eyebrow={t('home.local.marker')}
              title={t.rich('home.local.title', {
                em: (chunks) => <em className="font-normal italic text-accent">{chunks}</em>,
              })}
              subtitle={t('home.local.body')}
            />
          </Reveal>

          <Reveal y={18}>
            <ul className="mt-10 space-y-px overflow-hidden rounded-2xl border border-border bg-border">
              {POINT_KEYS.map((key, i) => (
                <li key={key} className="bg-card px-5 py-5">
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-xs tabular-nums text-primary">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="font-semibold text-foreground">
                      {t(`home.local.points.${key}.lead`)}
                    </span>
                  </div>
                  <p className="mt-1.5 pl-8 text-[0.95rem] leading-snug text-muted-foreground">
                    {t(`home.local.points.${key}.text`)}
                  </p>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>

        <Reveal y={20} delay={0.1} className="lg:pt-2">
          <TrilingualSpecimen caption={t('home.local.specimenCaption')} />
        </Reveal>
      </div>
    </section>
  )
}
