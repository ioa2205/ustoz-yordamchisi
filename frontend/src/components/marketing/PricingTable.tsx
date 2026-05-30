'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Check, Mail } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@app/ui'
import { TIERS, TIER_FEATURE_KEYS } from './config'

const SALES_EMAIL = 'sales@ustozyordamchisi.uz'

export function PricingTable() {
  const t = useTranslations('marketing')
  const [salesOpen, setSalesOpen] = useState(false)

  return (
    <>
      <div className="grid items-start gap-6 lg:grid-cols-3">
        {TIERS.map((tier) => {
          const highlighted = tier.highlighted
          return (
            <div
              key={tier.key}
              className={`relative flex h-full flex-col rounded-2xl border bg-card p-6 sm:p-8 ${
                highlighted
                  ? 'border-accent shadow-[var(--shadow-soft)] lg:-mt-2 lg:mb-2'
                  : 'border-border'
              }`}
            >
              {highlighted && (
                <span className="absolute -top-3 left-6 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
                  {t('pricingPage.mostPopular')}
                </span>
              )}
              <h3 className="text-lg font-semibold text-foreground">
                {t(`pricingPage.tiers.${tier.key}.name`)}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {t(`pricingPage.tiers.${tier.key}.description`)}
              </p>
              <p className="mt-5 flex items-baseline gap-1">
                <span className="text-4xl font-semibold tracking-tight text-foreground">
                  {t(`pricingPage.tiers.${tier.key}.price`)}
                </span>
                {tier.key !== 'school' && (
                  <span className="text-sm text-muted-foreground">{t('pricingPage.perMonth')}</span>
                )}
              </p>

              {tier.ctaAction === 'register' ? (
                <Link
                  href="/register"
                  className={`mt-6 inline-flex w-full items-center justify-center rounded-md px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    highlighted
                      ? 'bg-accent text-accent-foreground hover:bg-accent-600'
                      : 'border border-border text-foreground hover:bg-secondary'
                  }`}
                >
                  {t(`pricingPage.tiers.${tier.key}.cta`)}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => setSalesOpen(true)}
                  className="mt-6 inline-flex w-full items-center justify-center rounded-md border border-border px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {t(`pricingPage.tiers.${tier.key}.cta`)}
                </button>
              )}

              <ul className="mt-8 space-y-3 border-t border-border pt-6">
                {TIER_FEATURE_KEYS.map((feat) => (
                  <li key={feat} className="flex items-start gap-2 text-sm text-foreground">
                    <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                    {t(`pricingPage.tiers.${tier.key}.features.${feat}`)}
                  </li>
                ))}
              </ul>
            </div>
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
              className="inline-flex items-center justify-center gap-2 rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-600"
            >
              <Mail className="size-4" />
              {t('pricingPage.salesModal.emailLabel')}
            </a>
            <Link
              href="/contact"
              className="inline-flex items-center justify-center rounded-md border border-border px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary"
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
