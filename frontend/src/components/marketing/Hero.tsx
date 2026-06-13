import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { ArrowRight, Check } from 'lucide-react'
import { MotionGroup, RevealItem, Reveal } from './Reveal'
import { Atmosphere } from './Atmosphere'
import { GlassCard } from './GlassCard'
import { Eyebrow } from './SectionHeading'
import { AiBadge } from './AiBadge'
import { LessonPlanArtifact } from './artifacts'

/**
 * Opening spread — the dawn (01). An asymmetric composition on the warm canvas:
 * a huge fluid Fraunces headline springs in on the left while the real
 * lesson-plan artifact floats on the right over a slab of liquid glass that
 * catches a single sweep of cobalt light (the `gleam`). Cobalt = structure;
 * the one coral note is the AI marker on the generative artifact.
 */
export async function Hero() {
  const t = await getTranslations('marketing')

  return (
    <section className="relative overflow-hidden">
      <Atmosphere variant="hero" />

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid items-center gap-x-12 gap-y-16 py-20 lg:grid-cols-[1.05fr_0.95fr] lg:py-28">
          {/* Left — the promise */}
          <MotionGroup className="max-w-xl" stagger={0.07}>
            <RevealItem>
              <Eyebrow>{t('home.hero.label')}</Eyebrow>
            </RevealItem>

            <RevealItem>
              <h1 className="mt-6 text-balance font-serif text-[clamp(2.6rem,6.2vw,4.5rem)] font-medium leading-[1.02] tracking-[-0.03em] text-foreground">
                {t.rich('home.hero.title', {
                  em: (chunks) => <em className="font-normal italic text-accent">{chunks}</em>,
                })}
              </h1>
            </RevealItem>

            <RevealItem>
              <p className="mt-7 max-w-[34rem] text-pretty text-lg leading-relaxed text-muted-foreground">
                {t('home.hero.subtitle')}
              </p>
            </RevealItem>

            <RevealItem>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  href="/register"
                  className="group inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-panel)] transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  {t('home.hero.ctaPrimary')}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <a
                  href="#what-it-does"
                  className="inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-foreground underline-offset-4 transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  {t('home.hero.ctaSecondary')}
                  <ArrowRight className="size-4 -rotate-45" aria-hidden />
                </a>
              </div>
            </RevealItem>

            <RevealItem>
              <p className="mt-7 inline-flex items-center gap-2 text-sm text-muted-foreground">
                <Check className="size-4 text-success" aria-hidden />
                {t('home.hero.note')}
              </p>
            </RevealItem>
          </MotionGroup>

          {/* Right — the proof, floating in glass */}
          <Reveal y={24} delay={0.15}>
            <div className="relative mx-auto max-w-md lg:mr-0">
              {/* The light-slab behind the artifact: one glass layer, one gleam. */}
              <GlassCard variant="glass" className="gleam absolute -inset-4 -z-10" />

              <LessonPlanArtifact />

              {/* The single coral note — the AI marker on the generative artifact. */}
              <AiBadge className="absolute -right-3 -top-3" />

              <p className="mt-5 text-center font-mono text-[0.7rem] uppercase tracking-[0.18em] text-muted-foreground">
                {t('home.hero.artifactCaption')}
              </p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
