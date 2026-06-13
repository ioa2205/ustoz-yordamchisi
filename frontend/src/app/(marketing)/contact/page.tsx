import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { Clock, Mail } from 'lucide-react'
import { Atmosphere } from '@/components/marketing/Atmosphere'
import { Reveal } from '@/components/marketing/Reveal'
import { GlassCard } from '@/components/marketing/GlassCard'
import { ContactForm } from '@/components/marketing/ContactForm'
import { buildMarketingMetadata } from '@/lib/marketing/seo'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('contact')
}

export default async function ContactPage() {
  const t = await getTranslations('marketing')
  const email = t('contactPage.sidebar.email')

  return (
    <section className="relative overflow-hidden">
      <Atmosphere variant="soft" />
      <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
        <div className="grid gap-12 lg:grid-cols-[1.1fr_0.9fr]">
          <Reveal>
            <h1 className="text-balance font-serif text-[clamp(2.4rem,5vw,3.5rem)] leading-[1.04] tracking-[-0.02em] text-foreground">
              {t('contactPage.title')}
            </h1>
            <p className="mt-5 max-w-lg text-pretty text-lg leading-relaxed text-muted-foreground">
              {t('contactPage.subtitle')}
            </p>
            <GlassCard variant="paper" className="mt-8 p-6 sm:p-8">
              <ContactForm />
            </GlassCard>
          </Reveal>

          <Reveal delay={0.1}>
            <GlassCard variant="glass" className="p-6 sm:p-8">
              <h2 className="font-serif text-xl tracking-tight text-foreground">
                {t('contactPage.sidebar.title')}
              </h2>
              <ul className="mt-6 space-y-5">
                <li className="flex items-start gap-3">
                  <span className="inline-flex size-10 items-center justify-center rounded-2xl bg-accent-50 text-accent">
                    <Mail className="size-5" aria-hidden />
                  </span>
                  <span>
                    <span className="block text-sm text-muted-foreground">
                      {t('contactPage.sidebar.emailLabel')}
                    </span>
                    <a
                      href={`mailto:${email}`}
                      className="font-medium text-foreground underline-offset-4 transition-colors hover:text-accent hover:underline"
                    >
                      {email}
                    </a>
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="inline-flex size-10 items-center justify-center rounded-2xl bg-accent-50 text-accent">
                    <Clock className="size-5" aria-hidden />
                  </span>
                  <span>
                    <span className="block text-sm text-muted-foreground">
                      {t('contactPage.sidebar.responseLabel')}
                    </span>
                    <span className="font-medium text-foreground">{t('contactPage.sidebar.response')}</span>
                  </span>
                </li>
              </ul>
            </GlassCard>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
