'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Check, Mail, Sparkles } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  cn,
} from '@app/ui'
import { GlassCard } from './GlassCard'
import { TIERS, TIER_FEATURE_KEYS } from './config'

const SALES_EMAIL = 'sales@ustozyordamchisi.uz'

/**
 * Pricing tiers — unequal by design: the highlighted Pro tile rides a slab of
 * cobalt liquid glass and lifts above the two warm-paper tiers, so the page has
 * a clear focal point rather than three identical cards (§1, §4).
 */
export function PricingTable() {
  const t = useTranslations('marketing')
  const [salesOpen, setSalesOpen] = useState(false)

  return (
    <>
      <div className="grid items-start gap-5 lg:grid-cols-3">
        {TIERS.map((tier) => {
          const highlighted = tier.highlighted
          return (
            <GlassCard
              key={tier.key}
              variant={highlighted ? 'glass' : 'paper'}
              className={cn(
                'flex h-full flex-col p-7 sm:p-8',
                highlighted && 'lg:-mt-3 lg:mb-3',
              )}
            >
              {highlighted ? (
                <span className="mb-4 inline-flex w-fit items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
                  <Sparkles className="size-3.5" aria-hidden />
                  {t('pricingPage.mostPopular')}
                </span>
              ) : null}
              <h3 className="font-serif text-xl tracking-tight text-foreground">
                {t(`pricingPage.tiers.${tier.key}.name`)}
              </h3>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {t(`pricingPage.tiers.${tier.key}.description`)}
              </p>
              <p className="mt-6 flex items-baseline gap-1.5">
                <span className="font-serif text-[2.75rem] leading-none tracking-tight text-foreground">
                  {t(`pricingPage.tiers.${tier.key}.price`)}
                </span>
                {tier.key !== 'school' ? (
                  <span className="text-sm text-muted-foreground">{t('pricingPage.perMonth')}</span>
                ) : null}
              </p>

              {tier.ctaAction === 'register' ? (
                <Link
                  href="/register"
                  className={cn(
                    'mt-7 inline-flex w-full items-center justify-center rounded-full px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                    highlighted
                      ? 'bg-primary text-primary-foreground hover:bg-primary-hover'
                      : 'border border-border text-foreground hover:bg-secondary',
                  )}
                >
                  {t(`pricingPage.tiers.${tier.key}.cta`)}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => setSalesOpen(true)}
                  className="mt-7 inline-flex w-full items-center justify-center rounded-full border border-border px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  {t(`pricingPage.tiers.${tier.key}.cta`)}
                </button>
              )}

              <ul className="mt-8 space-y-3 border-t border-border pt-6">
                {TIER_FEATURE_KEYS.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5 text-sm text-foreground">
                    <Check className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                    {t(`pricingPage.tiers.${tier.key}.features.${feat}`)}
                  </li>
                ))}
              </ul>
            </GlassCard>
          )
        })}
      </div>

      <Dialog open={salesOpen} onOpenChange={setSalesOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('pricingPage.salesModal.title')}</DialogTitle>
            <DialogDescription>{t('pricingPage.salesModal.body')}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="sm:justify-start">
            <a
              href={`mailto:${SALES_EMAIL}`}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
            >
              <Mail className="size-4" />
              {t('pricingPage.salesModal.emailLabel')}
            </a>
            <Link
              href="/contact"
              className="inline-flex items-center justify-center rounded-full border border-border px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary"
              onClick={() => setSalesOpen(false)}
            >
              {t('pricingPage.salesModal.contactCta')}
            </Link>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
