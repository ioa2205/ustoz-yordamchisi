import type { Metadata } from 'next'
import type { ComponentType } from 'react'
import { getTranslations } from 'next-intl/server'
import { Check } from 'lucide-react'
import { cx } from '@/components/marketing/cx'
import { Atmosphere } from '@/components/marketing/Atmosphere'
import { SectionHeading, Eyebrow, type EyebrowTone } from '@/components/marketing/SectionHeading'
import { MotionGroup, RevealItem, Reveal } from '@/components/marketing/Reveal'
import { AiBadge } from '@/components/marketing/AiBadge'
import { CtaBlock } from '@/components/marketing/CtaBlock'
import { GradebookArtifact, LessonPlanArtifact, ScribeArtifact } from '@/components/marketing/artifacts'
import type { FeatureKey } from '@/components/marketing/config'
import { buildMarketingMetadata } from '@/lib/marketing/seo'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('features')
}

const SECTIONS: {
  key: FeatureKey
  Artifact: ComponentType
  tone: EyebrowTone
  generative: boolean
}[] = [
  { key: 'copilot', Artifact: LessonPlanArtifact, tone: 'ai', generative: true },
  { key: 'gradebook', Artifact: GradebookArtifact, tone: 'accent', generative: false },
  { key: 'scribe', Artifact: ScribeArtifact, tone: 'ai', generative: true },
]

const POINTS = ['a', 'b', 'c', 'd'] as const

export default async function FeaturesPage() {
  const t = await getTranslations('marketing')

  return (
    <>
      <section className="relative overflow-hidden">
        <Atmosphere variant="soft" />
        <div className="relative mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:py-28">
          <Reveal>
            <SectionHeading
              as="h1"
              align="center"
              title={t('featuresPage.title')}
              subtitle={t('featuresPage.subtitle')}
              titleClassName="text-[clamp(2.4rem,5vw,3.75rem)] leading-[1.04]"
            />
          </Reveal>
        </div>
      </section>

      <div className="space-y-20 pb-8 sm:space-y-28">
        {SECTIONS.map(({ key, Artifact, tone, generative }, index) => {
          const reversed = index % 2 === 1
          const check = tone === 'ai' ? 'text-ai' : 'text-accent'
          return (
            <MotionGroup
              key={key}
              className="mx-auto grid max-w-6xl items-center gap-x-14 gap-y-10 px-4 sm:px-6 lg:grid-cols-2"
              stagger={0.08}
            >
              <RevealItem className={reversed ? 'lg:order-2' : ''}>
                <Eyebrow tone={tone}>{t(`featuresPage.${key}.eyebrow`)}</Eyebrow>
                <h2 className="mt-4 max-w-[18ch] text-balance font-serif text-3xl leading-tight tracking-[-0.015em] text-foreground sm:text-[2.25rem]">
                  {t(`featuresPage.${key}.title`)}
                </h2>
                <p className="mt-5 max-w-[50ch] text-pretty text-lg leading-relaxed text-muted-foreground">
                  {t(`featuresPage.${key}.body`)}
                </p>
                <ul className="mt-7 grid gap-3 border-t border-border pt-6 sm:grid-cols-2">
                  {POINTS.map((point) => (
                    <li key={point} className="flex items-start gap-2.5 text-[0.95rem] text-foreground">
                      <Check className={cx('mt-0.5 size-4 shrink-0', check)} aria-hidden />
                      {t(`featuresPage.${key}.points.${point}`)}
                    </li>
                  ))}
                </ul>
              </RevealItem>

              <RevealItem className={reversed ? 'lg:order-1' : ''}>
                <div className="relative mx-auto max-w-md">
                  <Artifact />
                  {generative ? <AiBadge className="absolute -right-3 -top-3" /> : null}
                </div>
              </RevealItem>
            </MotionGroup>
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
