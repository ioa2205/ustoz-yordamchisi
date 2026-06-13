import { getTranslations } from 'next-intl/server'
import { cx } from './cx'
import { MotionGroup, RevealItem, Reveal } from './Reveal'
import { SectionHeading, Eyebrow, type EyebrowTone } from './SectionHeading'

/**
 * "How it works" — the Ask → Generate → Make-it-yours workflow, drawn as a light
 * rail rather than three pills with arrows (§1 subversion). The middle "Generate"
 * node is the single coral node — the AI moment on the rail. On desktop the three
 * beats sit on one horizontal rule; on mobile they stack as big numbered steps.
 */

const STEPS = [
  { key: 's1', tone: 'bg-primary text-primary-foreground', eyebrow: 'accent' as EyebrowTone },
  { key: 's2', tone: 'bg-ai text-ai-foreground', eyebrow: 'ai' as EyebrowTone },
  { key: 's3', tone: 'bg-primary text-primary-foreground', eyebrow: 'accent' as EyebrowTone },
] as const

export async function HowItWorks() {
  const t = await getTranslations('marketing')

  return (
    <section className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
      <Reveal>
        <SectionHeading
          eyebrow={t('home.how.marker')}
          title={t('home.how.title')}
          subtitle={t('home.how.subtitle')}
        />
      </Reveal>

      <MotionGroup className="relative mt-14 grid gap-y-12 lg:grid-cols-3 lg:gap-x-10" stagger={0.1}>
        {/* The rail — a thread of light from cobalt through the coral generate node. */}
        <span
          aria-hidden
          className="absolute left-[16.7%] right-[16.7%] top-6 hidden h-px bg-gradient-to-r from-accent/50 via-ai/50 to-accent/50 lg:block"
        />

        {STEPS.map((step, i) => (
          <RevealItem key={step.key} className="relative flex gap-5 lg:flex-col lg:gap-6">
            <span
              className={cx(
                'relative z-10 grid size-12 shrink-0 place-items-center rounded-2xl font-serif text-xl shadow-[var(--shadow-panel)]',
                step.tone,
              )}
            >
              {i + 1}
            </span>
            <div className="pt-1.5 lg:pt-0">
              <Eyebrow tone={step.eyebrow}>{t(`home.how.steps.${step.key}.name`)}</Eyebrow>
              <h3 className="mt-3 text-balance font-serif text-xl leading-tight tracking-[-0.01em] text-foreground sm:text-[1.4rem]">
                {t(`home.how.steps.${step.key}.title`)}
              </h3>
              <p className="mt-2.5 max-w-[40ch] text-pretty leading-relaxed text-muted-foreground">
                {t(`home.how.steps.${step.key}.body`)}
              </p>
            </div>
          </RevealItem>
        ))}
      </MotionGroup>
    </section>
  )
}
