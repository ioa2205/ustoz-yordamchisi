import { getLocale, getTranslations } from 'next-intl/server'
import { Reveal } from './Reveal'
import stats from './stats.json'

type Stat = { id: string; value: number; suffix: string }

export async function Stats() {
  const t = await getTranslations('marketing')
  const locale = await getLocale()
  const nf = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 })

  return (
    <section className="bg-primary text-primary-foreground">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <Reveal className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t('stats.title')}</h2>
          <p className="mt-3 text-primary-foreground/70">{t('stats.subtitle')}</p>
        </Reveal>

        <dl className="mt-12 grid grid-cols-2 gap-8 sm:grid-cols-4">
          {(stats as Stat[]).map((stat, index) => (
            <Reveal key={stat.id} delay={index * 0.06} className="text-center">
              <dt className="sr-only">{t(`stats.items.${stat.id}`)}</dt>
              <dd className="text-4xl font-semibold tracking-tight sm:text-5xl">
                {nf.format(stat.value)}
                <span className="text-accent-300">{stat.suffix}</span>
              </dd>
              <p className="mt-2 text-sm text-primary-foreground/70" aria-hidden>
                {t(`stats.items.${stat.id}`)}
              </p>
            </Reveal>
          ))}
        </dl>

        <p className="mt-10 text-center text-xs text-primary-foreground/70">{t('stats.disclaimer')}</p>
      </div>
    </section>
  )
}
