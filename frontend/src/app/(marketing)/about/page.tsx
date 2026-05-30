import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { Reveal } from '@/components/marketing/Reveal'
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
      <section className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6 lg:py-24">
        <Reveal>
          <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            {t('aboutPage.title')}
          </h1>
          <p className="mt-5 text-lg text-muted-foreground">{t('aboutPage.subtitle')}</p>
        </Reveal>
      </section>

      <section className="mx-auto max-w-3xl px-4 sm:px-6">
        <Reveal>
          <div className="rounded-2xl border border-border bg-card p-8 sm:p-10">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-accent-700 dark:text-accent-300">
              {t('aboutPage.missionTitle')}
            </h2>
            <p className="mt-4 text-pretty text-xl font-medium text-foreground">{t('aboutPage.mission')}</p>
          </div>
        </Reveal>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <Reveal className="text-center">
          <h2 className="text-3xl font-semibold tracking-tight text-foreground">{t('aboutPage.valuesTitle')}</h2>
        </Reveal>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {VALUE_KEYS.map((key, index) => {
            const Icon = VALUE_ICONS[key]
            return (
              <Reveal key={key} delay={index * 0.08}>
                <article className="h-full rounded-2xl border border-border bg-card p-6">
                  <span className="inline-flex size-11 items-center justify-center rounded-xl bg-accent-50 text-accent-700">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <h3 className="mt-5 text-lg font-semibold text-foreground">
                    {t(`aboutPage.values.${key}.title`)}
                  </h3>
                  <p className="mt-2 text-sm text-muted-foreground">{t(`aboutPage.values.${key}.body`)}</p>
                </article>
              </Reveal>
            )
          })}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
        <Reveal className="text-center">
          <h2 className="text-3xl font-semibold tracking-tight text-foreground">{t('aboutPage.teamTitle')}</h2>
          <p className="mt-3 text-muted-foreground">{t('aboutPage.teamNote')}</p>
        </Reveal>
        <div className="mx-auto mt-12 grid max-w-3xl gap-6 sm:grid-cols-3">
          {TEAM_KEYS.map((key, index) => (
            <Reveal key={key} delay={index * 0.08} className="text-center">
              <div
                aria-hidden
                className="mx-auto size-20 rounded-full bg-gradient-to-br from-accent-200 to-accent-400"
              />
              <h3 className="mt-4 font-semibold text-foreground">{t(`aboutPage.team.${key}.name`)}</h3>
              <p className="text-sm text-muted-foreground">{t(`aboutPage.team.${key}.role`)}</p>
            </Reveal>
          ))}
        </div>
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
