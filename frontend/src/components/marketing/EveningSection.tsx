import { getTranslations } from 'next-intl/server'
import { Reveal } from './Reveal'
import { SectionMarker } from './editorial'
import { EveningTimeline } from './artifacts'

const TASK_KEYS = ['t1', 't2', 't3'] as const

/**
 * The evening that disappears (02). Dramatizes the core truth — the lesson ends
 * at three, but planning, quizzes and grading follow the teacher home — and
 * ends on the turn where the product absorbs that second shift.
 */
export async function EveningSection() {
  const t = await getTranslations('marketing')

  const tasks = TASK_KEYS.map((key) => ({
    time: t(`home.evening.tasks.${key}.time`),
    label: t(`home.evening.tasks.${key}.label`),
  }))

  return (
    <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
      <Reveal>
        <SectionMarker index="02" label={t('home.evening.marker')} />
      </Reveal>

      <div className="mt-10 grid gap-x-14 gap-y-10 lg:grid-cols-[1fr_0.82fr] lg:items-start">
        <div>
          <Reveal y={16}>
            <h2 className="max-w-[18ch] text-balance font-serif text-3xl leading-[1.08] tracking-[-0.015em] text-foreground sm:text-[2.75rem]">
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
            <p className="mt-6 max-w-[46ch] font-serif text-xl italic leading-snug text-foreground">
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
    </section>
  )
}
