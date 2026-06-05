import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { ArrowRight } from 'lucide-react'
import { Reveal } from './Reveal'
import { MarginNote } from './editorial'
import { LessonPlanArtifact } from './artifacts'

/**
 * Opening spread (01). An asymmetric editorial composition: a literary serif
 * headline hanging on the left, the real lesson-plan artifact sitting calmly to
 * the right behind a faint editorial gutter rule. No tilt, no float, no blob.
 */
export async function Hero() {
  const t = await getTranslations('marketing')

  return (
    <section className="relative overflow-hidden">
      {/* Faint ledger lines — a printed-page texture, not a glowing blob. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.35] [mask-image:linear-gradient(to_bottom,black,transparent_75%)]"
        style={{
          backgroundImage:
            'linear-gradient(to right, hsl(var(--border)) 1px, transparent 1px)',
          backgroundSize: '8.333% 100%',
        }}
      />

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid items-center gap-x-12 gap-y-14 py-20 lg:grid-cols-[1.08fr_0.92fr] lg:py-28">
          <div>
            <Reveal y={12}>
              <MarginNote>{t('home.hero.label')}</MarginNote>
            </Reveal>

            <Reveal y={16} delay={0.06}>
              <h1 className="mt-6 text-balance text-[2.6rem] leading-[1.04] tracking-[-0.02em] text-foreground sm:text-6xl lg:text-[4.25rem]">
                {t.rich('home.hero.title', {
                  em: (chunks) => <em className="font-normal italic text-accent">{chunks}</em>,
                })}
              </h1>
            </Reveal>

            <Reveal y={16} delay={0.12}>
              <p className="mt-7 max-w-[34rem] text-pretty text-lg leading-relaxed text-muted-foreground">
                {t('home.hero.subtitle')}
              </p>
            </Reveal>

            <Reveal y={16} delay={0.18}>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  href="/register"
                  className="group inline-flex items-center justify-center gap-2 rounded-md bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground shadow-[var(--shadow-panel)] transition-colors hover:bg-accent-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  {t('home.hero.ctaPrimary')}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <a
                  href="#what-it-does"
                  className="inline-flex items-center justify-center gap-2 px-2 py-3 text-sm font-semibold text-foreground underline-offset-4 transition-colors hover:text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-md"
                >
                  {t('home.hero.ctaSecondary')}
                </a>
              </div>
            </Reveal>

            <Reveal y={12} delay={0.24}>
              <p className="mt-7 font-mono text-xs uppercase tracking-[0.16em] text-muted-foreground">
                {t('home.hero.note')}
              </p>
            </Reveal>
          </div>

          <Reveal y={20} delay={0.16} className="lg:border-l lg:border-border lg:pl-12">
            <div className="mx-auto max-w-md">
              <LessonPlanArtifact />
              <MarginNote className="mt-4 text-center lg:text-left">
                {t('home.hero.artifactCaption')}
              </MarginNote>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
