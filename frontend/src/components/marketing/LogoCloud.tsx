import { getTranslations } from 'next-intl/server'
import { GraduationCap } from 'lucide-react'
import { Reveal } from './Reveal'

// Placeholder partner-school wordmarks. Replace with real partner logos
// (SVG in /public, inlined) when they're available.
const SCHOOLS = ['Maktab №1', 'Lyceum 14', 'Ilm Maktabi', 'Tashkent IT', 'Gymnasium 5', 'Bilim School']

export async function LogoCloud() {
  const t = await getTranslations('marketing')

  return (
    <section className="border-y border-border bg-card/40">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <Reveal>
          <p className="text-center text-sm font-medium text-muted-foreground">{t('logos.title')}</p>
          <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
            {SCHOOLS.map((name) => (
              <li
                key={name}
                className="inline-flex items-center gap-2 text-base font-semibold text-muted-foreground/70 grayscale"
              >
                <GraduationCap className="size-5" aria-hidden />
                {name}
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  )
}
