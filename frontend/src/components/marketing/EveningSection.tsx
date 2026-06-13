import { getTranslations } from 'next-intl/server'
import { Reveal } from './Reveal'
import { Eyebrow } from './SectionHeading'
import { Atmosphere } from './Atmosphere'
import { EveningTimeline } from './artifacts'

const TASK_KEYS = ['t1', 't2', 't3'] as const

/**
 * The second shift — the night (02). The one section where darkness is the
 * point: a scoped `.dark` island (always Dusk, in either theme) that dramatizes
 * the evening teaching steals, then turns on the beat where the product gives it
 * back. Cobalt + coral light bloom through the dark; the timeline rail glows
 * inside it.
 */
export async function EveningSection() {
  const t = await getTranslations('marketing')

  const tasks = TASK_KEYS.map((key) => ({
    time: t(`home.evening.tasks.${key}.time`),
    label: t(`home.evening.tasks.${key}.label`),
  }))

  return (
    <section className="dark relative overflow-hidden bg-background text-foreground">
      <Atmosphere variant="dusk" />

      <div className="relative mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:py-28">
        <Reveal>
          <Eyebrow tone="ai">{t('home.evening.marker')}</Eyebrow>
        </Reveal>

        <div className="mt-10 grid gap-x-14 gap-y-12 lg:grid-cols-[1fr_0.82fr] lg:items-start">
          <div>
            <Reveal y={16}>
              <h2 className="max-w-[18ch] text-balance font-serif text-3xl leading-[1.08] tracking-[-0.02em] text-foreground sm:text-[2.85rem]">
                {t.rich('home.evening.title', {
                  em: (chunks) => <em className="font-normal italic text-accent">{chunks}</em>,
                })}
              </h2>
            </Reveal>
            <Reveal y={16} delay={0.08}>
              <p className="mt-6 max-w-[52ch] text-pretty text-lg leading-relaxed text-muted-foreground">
                {t('home.evening.body')}
              </p>
            </Reveal>
            <Reveal y={12} delay={0.14}>
              <p className="mt-7 max-w-[46ch] font-serif text-xl italic leading-snug text-foreground">
                {t('home.evening.closing')}
              </p>
            </Reveal>
          </div>

          <Reveal y={20} delay={0.1}>
            <EveningTimeline
              workLabel={t('home.evening.timelineLabel')}
              tasks={tasks}
              handledLabel={t('home.evening.handled')}
            />
          </Reveal>
        </div>
      </div>
    </section>
  )
}
