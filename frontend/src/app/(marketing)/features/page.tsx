import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { Check } from 'lucide-react'
import { Reveal } from '@/components/marketing/Reveal'
import { CtaBlock } from '@/components/marketing/CtaBlock'
import { CopilotShot, GradebookShot, ScribeShot } from '@/components/marketing/illustrations'
import { FEATURE_PAGE_ICONS, type FeatureKey } from '@/components/marketing/config'
import { buildMarketingMetadata } from '@/lib/marketing/seo'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('features')
}

const SECTIONS: { key: FeatureKey; Shot: () => React.ReactElement }[] = [
  { key: 'copilot', Shot: CopilotShot },
  { key: 'gradebook', Shot: GradebookShot },
  { key: 'scribe', Shot: ScribeShot },
]

const POINTS = ['a', 'b', 'c', 'd'] as const

export default async function FeaturesPage() {
  const t = await getTranslations('marketing')

  return (
    <>
      <section className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6 lg:py-24">
        <Reveal>
          <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            {t('featuresPage.title')}
          </h1>
          <p className="mt-5 text-lg text-muted-foreground">{t('featuresPage.subtitle')}</p>
        </Reveal>
      </section>

      <div className="space-y-20 pb-12 sm:space-y-28">
        {SECTIONS.map(({ key, Shot }, index) => {
          const Icon = FEATURE_PAGE_ICONS[key]
          const reversed = index % 2 === 1
          return (
            <section key={key} className="mx-auto max-w-6xl px-4 sm:px-6">
              <div className="grid items-center gap-12 lg:grid-cols-2">
                <Reveal className={reversed ? 'lg:order-2' : ''}>
                  <div className="inline-flex items-center gap-2 text-sm font-semibold text-accent-700 dark:text-accent-300">
                    <Icon className="size-5" aria-hidden />
                    {t(`featuresPage.${key}.eyebrow`)}
                  </div>
                  <h2 className="mt-3 text-3xl font-semibold tracking-tight text-foreground">
                    {t(`featuresPage.${key}.title`)}
                  </h2>
                  <p className="mt-4 text-lg text-muted-foreground">{t(`featuresPage.${key}.body`)}</p>
                  <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                    {POINTS.map((point) => (
                      <li key={point} className="flex items-start gap-2 text-sm text-foreground">
                        <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                        {t(`featuresPage.${key}.points.${point}`)}
                      </li>
                    ))}
                  </ul>
                </Reveal>
                <Reveal delay={0.1} className={reversed ? 'lg:order-1' : ''}>
                  <Shot />
                </Reveal>
              </div>
            </section>
          )
        })}
      </div>

      <CtaBlock
        title={t('featuresPage.cta.title')}
        subtitle={t('featuresPage.cta.subtitle')}
        primaryHref="/register"
        primaryLabel={t('hero.ctaPrimary')}
        secondaryHref="/pricing"
        secondaryLabel={t('nav.pricing')}
      />
    </>
  )
}
