import { getTranslations } from 'next-intl/server'
import { cx } from './cx'
import { Reveal } from './Reveal'
import { SectionHeading } from './SectionHeading'

/**
 * Editorial Q&A. Built on native `<details>`/`<summary>` so it's keyboard- and
 * screen-reader-complete with zero client JS, then skinned as a printed
 * interview — running number, serif question, a custom +/− mark — rather than a
 * generic chevron accordion (§1 subversion). Reused on the home page and /pricing.
 */

export interface FaqItem {
  q: string
  a: string
}

/** The bare list — drop it into any section. First item opens by default. */
export function FaqColumn({
  items,
  defaultOpen = 0,
  className,
}: {
  items: FaqItem[]
  defaultOpen?: number
  className?: string
}) {
  return (
    <div className={cx('border-t border-border', className)}>
      {items.map((item, i) => (
        <details
          key={i}
          open={i === defaultOpen}
          className="group border-b border-border"
        >
          <summary className="flex cursor-pointer list-none items-center gap-4 py-5 outline-none transition-colors hover:text-accent focus-visible:rounded-md focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
            <span className="font-mono text-xs tabular-nums text-primary">
              {String(i + 1).padStart(2, '0')}
            </span>
            <span className="flex-1 text-pretty font-serif text-lg leading-snug tracking-[-0.01em] text-foreground">
              {item.q}
            </span>
            {/* + that becomes − when open. */}
            <span aria-hidden className="relative size-4 shrink-0">
              <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-primary" />
              <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-primary transition-transform duration-200 [transition-timing-function:var(--ease-standard)] group-open:scale-y-0" />
            </span>
          </summary>
          <p className="max-w-[60ch] pb-6 pl-10 pr-6 text-pretty leading-relaxed text-muted-foreground">
            {item.a}
          </p>
        </details>
      ))}
    </div>
  )
}

const HOME_FAQ_KEYS = ['q1', 'q2', 'q3', 'q4'] as const

/** Home-page FAQ section — magazine layout: heading column + Q&A column. */
export async function HomeFaq() {
  const t = await getTranslations('marketing')
  const items: FaqItem[] = HOME_FAQ_KEYS.map((k) => ({
    q: t(`home.faq.items.${k}.q`),
    a: t(`home.faq.items.${k}.a`),
  }))

  return (
    <section className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
      <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
        <Reveal>
          <div className="lg:sticky lg:top-28">
            <SectionHeading
              eyebrow={t('home.faq.marker')}
              title={t('home.faq.title')}
              subtitle={t('home.faq.subtitle')}
            />
          </div>
        </Reveal>
        <Reveal y={20} delay={0.08}>
          <FaqColumn items={items} />
        </Reveal>
      </div>
    </section>
  )
}
