'use client'

import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useTranslations } from 'next-intl'
import { ChevronLeft, ChevronRight, Quote, Star } from 'lucide-react'
import { TESTIMONIAL_KEYS } from './config'

export function Testimonials() {
  const t = useTranslations('marketing')
  const reduce = useReducedMotion()
  const [index, setIndex] = useState(0)
  const count = TESTIMONIAL_KEYS.length

  const go = (next: number) => setIndex((next + count) % count)
  const key = TESTIMONIAL_KEYS[index]

  return (
    <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          {t('testimonials.title')}
        </h2>
        <p className="mt-4 text-lg text-muted-foreground">{t('testimonials.subtitle')}</p>
      </div>

      <div
        className="mx-auto mt-12 max-w-3xl"
        aria-roledescription="carousel"
        aria-label={t('testimonials.title')}
      >
        <div className="relative min-h-56 rounded-2xl border border-border bg-card p-8 sm:p-10">
          <Quote className="size-8 text-accent-300" aria-hidden />
          <AnimatePresence mode="wait" initial={false}>
            <motion.figure
              key={key}
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 1 } : { opacity: 0, y: -8 }}
              transition={{ duration: 0.3, ease: [0.2, 0, 0, 1] }}
            >
              <div className="mt-2 flex gap-0.5" aria-hidden>
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className="size-4 fill-warning text-warning" />
                ))}
              </div>
              <blockquote className="mt-4 text-balance text-xl font-medium text-foreground">
                “{t(`testimonials.items.${key}.quote`)}”
              </blockquote>
              <figcaption className="mt-6 flex items-center gap-3">
                <span className="inline-flex size-10 items-center justify-center rounded-full bg-accent-100 text-sm font-semibold text-accent-700">
                  {t(`testimonials.items.${key}.author`).charAt(0)}
                </span>
                <span>
                  <span className="block text-sm font-semibold text-foreground">
                    {t(`testimonials.items.${key}.author`)}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {t(`testimonials.items.${key}.role`)}
                  </span>
                </span>
              </figcaption>
            </motion.figure>
          </AnimatePresence>
        </div>

        <div className="mt-6 flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => go(index - 1)}
            aria-label="Previous testimonial"
            className="inline-flex size-9 items-center justify-center rounded-full border border-border text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronLeft className="size-4" />
          </button>
          <div className="flex gap-2">
            {TESTIMONIAL_KEYS.map((item, i) => (
              <button
                key={item}
                type="button"
                onClick={() => go(i)}
                aria-label={`Go to testimonial ${i + 1}`}
                aria-current={i === index ? 'true' : undefined}
                className="flex size-6 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span
                  className={`block h-2 rounded-full transition-all ${
                    i === index ? 'w-5 bg-accent' : 'w-2 bg-border'
                  }`}
                />
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => go(index + 1)}
            aria-label="Next testimonial"
            className="inline-flex size-9 items-center justify-center rounded-full border border-border text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
    </section>
  )
}
