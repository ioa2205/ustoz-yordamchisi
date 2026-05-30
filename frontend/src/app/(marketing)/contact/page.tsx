import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { Clock, Mail } from 'lucide-react'
import { Reveal } from '@/components/marketing/Reveal'
import { ContactForm } from '@/components/marketing/ContactForm'
import { buildMarketingMetadata } from '@/lib/marketing/seo'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('contact')
}

export default async function ContactPage() {
  const t = await getTranslations('marketing')
  const email = t('contactPage.sidebar.email')

  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
      <div className="grid gap-12 lg:grid-cols-[1.1fr_0.9fr]">
        <Reveal>
          <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            {t('contactPage.title')}
          </h1>
          <p className="mt-4 max-w-lg text-lg text-muted-foreground">{t('contactPage.subtitle')}</p>
          <div className="mt-8">
            <ContactForm />
          </div>
        </Reveal>

        <Reveal delay={0.1}>
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
            <h2 className="text-lg font-semibold text-foreground">{t('contactPage.sidebar.title')}</h2>
            <ul className="mt-6 space-y-5">
              <li className="flex items-start gap-3">
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-accent-50 text-accent-700">
                  <Mail className="size-5" aria-hidden />
                </span>
                <span>
                  <span className="block text-sm text-muted-foreground">
                    {t('contactPage.sidebar.emailLabel')}
                  </span>
                  <a href={`mailto:${email}`} className="font-medium text-foreground hover:text-accent-700">
                    {email}
                  </a>
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-accent-50 text-accent-700">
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
          </div>
        </Reveal>
      </div>
    </section>
  )
}
