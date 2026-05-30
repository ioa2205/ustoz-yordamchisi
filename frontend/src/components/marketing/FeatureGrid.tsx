import { getTranslations } from 'next-intl/server'
import { Check } from 'lucide-react'
import { Reveal } from './Reveal'
import { FEATURES } from './config'

const POINT_KEYS = ['a', 'b', 'c'] as const

export async function FeatureGrid() {
  const t = await getTranslations('marketing')

  return (
    <section id="features" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
      <Reveal className="mx-auto max-w-2xl text-center">
        <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          {t('features.title')}
        </h2>
        <p className="mt-4 text-lg text-muted-foreground">{t('features.subtitle')}</p>
      </Reveal>

      <div className="mt-14 grid gap-6 md:grid-cols-3">
        {FEATURES.map((feature, index) => {
          const Icon = feature.icon
          return (
            <Reveal key={feature.key} delay={index * 0.08}>
              <article className="flex h-full flex-col rounded-2xl border border-border bg-card p-6 transition-shadow hover:shadow-[var(--shadow-panel)]">
                <span className={`inline-flex size-11 items-center justify-center rounded-xl ${feature.tile}`}>
                  <Icon className="size-5" aria-hidden />
                </span>
                <h3 className="mt-5 text-lg font-semibold text-foreground">
                  {t(`features.${feature.key}.name`)}
                </h3>
                <p className="mt-1 text-sm font-medium text-accent-700 dark:text-accent-300">
                  {t(`features.${feature.key}.tagline`)}
                </p>
                <p className="mt-3 text-sm text-muted-foreground">
                  {t(`features.${feature.key}.description`)}
                </p>
                <ul className="mt-5 space-y-2 border-t border-border pt-5">
                  {POINT_KEYS.map((point) => (
                    <li key={point} className="flex items-start gap-2 text-sm text-foreground">
                      <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                      {t(`features.${feature.key}.points.${point}`)}
                    </li>
                  ))}
                </ul>
              </article>
            </Reveal>
          )
        })}
      </div>
    </section>
  )
}
