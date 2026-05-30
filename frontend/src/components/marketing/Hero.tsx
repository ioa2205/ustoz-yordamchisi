import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { ArrowRight } from 'lucide-react'
import { Reveal } from './Reveal'
import { HeroPreview } from './illustrations'

export async function Hero() {
  const t = await getTranslations('marketing')

  return (
    <section className="relative overflow-hidden">
      {/* Soft accent wash — decorative, behind content. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-32 h-96 bg-[radial-gradient(60%_60%_at_50%_0%,hsl(var(--accent)/0.12),transparent)]"
      />
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
        <Reveal>
          <div className="inline-flex items-center gap-2 rounded-full border border-accent-200 bg-accent-50 px-3 py-1 text-xs font-medium text-accent-700">
            <span className="size-1.5 rounded-full bg-accent-500" />
            {t('hero.badge')}
          </div>
          <h1 className="mt-5 text-balance text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            {t('hero.title')}
          </h1>
          <p className="mt-5 max-w-xl text-pretty text-lg text-muted-foreground">
            {t('hero.subtitle')}
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/register"
              className="inline-flex items-center justify-center gap-2 rounded-md bg-accent px-5 py-3 text-sm font-semibold text-accent-foreground shadow-sm transition-colors hover:bg-accent-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              {t('hero.ctaPrimary')}
              <ArrowRight className="size-4" />
            </Link>
            <Link
              href="/features"
              className="inline-flex items-center justify-center rounded-md border border-border bg-background px-5 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t('hero.ctaSecondary')}
            </Link>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">{t('hero.note')}</p>
        </Reveal>

        <Reveal delay={0.1} className="lg:pl-6">
          <HeroPreview />
        </Reveal>
      </div>
    </section>
  )
}
