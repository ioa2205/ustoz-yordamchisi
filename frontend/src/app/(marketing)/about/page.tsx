import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { Atmosphere } from '@/components/marketing/Atmosphere'
import { SectionHeading, Eyebrow } from '@/components/marketing/SectionHeading'
import { GlassCard } from '@/components/marketing/GlassCard'
import { MotionGroup, RevealItem, Reveal } from '@/components/marketing/Reveal'
import { CtaBlock } from '@/components/marketing/CtaBlock'
import { TEAM_KEYS, VALUE_ICONS, VALUE_KEYS } from '@/components/marketing/config'
import { buildMarketingMetadata } from '@/lib/marketing/seo'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('about')
}

export default async function AboutPage() {
  const t = await getTranslations('marketing')

  return (
    <>
      <section className="relative overflow-hidden">
        <Atmosphere variant="soft" />
        <div className="relative mx-auto max-w-3xl px-4 py-20 text-center sm:px-6 lg:py-28">
          <Reveal>
            <SectionHeading
              as="h1"
              align="center"
              title={t('aboutPage.title')}
              subtitle={t('aboutPage.subtitle')}
              titleClassName="text-[clamp(2.4rem,5vw,3.75rem)] leading-[1.04]"
            />
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 sm:px-6">
        <Reveal y={20}>
          <GlassCard variant="glass" className="p-8 sm:p-10">
            <Eyebrow>{t('aboutPage.missionTitle')}</Eyebrow>
            <p className="mt-5 text-pretty font-serif text-2xl leading-snug tracking-[-0.01em] text-foreground sm:text-[1.75rem]">
              {t('aboutPage.mission')}
            </p>
          </GlassCard>
        </Reveal>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
        <Reveal>
          <SectionHeading align="center" title={t('aboutPage.valuesTitle')} />
        </Reveal>
        <MotionGroup className="mt-12 grid gap-5 md:grid-cols-3" stagger={0.08}>
          {VALUE_KEYS.map((key) => {
            const Icon = VALUE_ICONS[key]
            return (
              <RevealItem key={key}>
                <GlassCard variant="paper" className="h-full p-7">
                  <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-accent-50 text-accent">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <h3 className="mt-5 font-serif text-xl tracking-tight text-foreground">
                    {t(`aboutPage.values.${key}.title`)}
                  </h3>
                  <p className="mt-2.5 text-[0.95rem] leading-relaxed text-muted-foreground">
                    {t(`aboutPage.values.${key}.body`)}
                  </p>
                </GlassCard>
              </RevealItem>
            )
          })}
        </MotionGroup>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-4 sm:px-6">
        <Reveal>
          <SectionHeading
            align="center"
            title={t('aboutPage.teamTitle')}
            subtitle={t('aboutPage.teamNote')}
          />
        </Reveal>
        <MotionGroup className="mx-auto mt-12 grid max-w-3xl gap-6 sm:grid-cols-3" stagger={0.08}>
          {TEAM_KEYS.map((key) => (
            <RevealItem key={key} className="text-center">
              <div
                aria-hidden
                className="mx-auto size-20 rounded-full bg-gradient-to-br from-accent-200 to-accent-500 ring-1 ring-border"
              />
              <h3 className="mt-4 font-semibold text-foreground">{t(`aboutPage.team.${key}.name`)}</h3>
              <p className="text-sm text-muted-foreground">{t(`aboutPage.team.${key}.role`)}</p>
            </RevealItem>
          ))}
        </MotionGroup>
      </section>

      <CtaBlock
        title={t('cta.title')}
        subtitle={t('cta.subtitle')}
        primaryHref="/register"
        primaryLabel={t('cta.primary')}
        secondaryHref="/contact"
        secondaryLabel={t('cta.secondary')}
      />
    </>
  )
}
