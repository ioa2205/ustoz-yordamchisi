'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { LanguageMenu } from '@/components/site/controls'

export interface AccountAsideCopy {
  eyebrow: string
  /** Statement, split so each language chooses where the indigo starts. */
  lead: string
  tail?: string | undefined
  body: string
  /** Short reassurances, shown as a checked list (sign-up). */
  points?: readonly string[] | undefined
  note?: string | undefined
  noteIcon?: LucideIcon | undefined
}

export type AccountShellVariant =
  | 'sky-left'
  | 'sky-right'
  | 'verification'
  | 'recovery'
  | 'utility'

/**
 * Shared account-flow frame. The variants are deliberately compositional:
 * entry screens use the sky, verification is a progress-first utility layout,
 * and recovery is a sparse editorial page. Forms and their behaviour remain
 * owned by each route.
 */

export function AccountShell({
  aside,
  eyebrow,
  title,
  subtitle,
  back,
  wide,
  variant = 'sky-left',
  children,
}: {
  aside: AccountAsideCopy
  eyebrow: string
  title: string
  subtitle?: string | undefined
  /** Where the top-left link goes. On phones the brand lockup does this job. */
  back: { href: string; label: string }
  wide?: boolean | undefined
  variant?: AccountShellVariant | undefined
  children: ReactNode
}) {
  const t = useTranslations('auth')
  const NoteIcon = aside.noteIcon

  return (
    <div className="uy-ac" data-variant={variant}>
      <header className="uy-ac-masthead">
        <Link href="/" className="uy-ac-wordmark" aria-label="Ustoz-Yordamchisi">
          Ustoz-Yordamchisi
        </Link>
        <div className="uy-ac-tools">
          <LanguageMenu />
          <span className="uy-ac-tool-rule" aria-hidden="true" />
          <Link href="/contact" className="uy-ac-help">
            {t('help')}
          </Link>
        </div>
      </header>

      <aside className="uy-ac-aside">
        <div className="uy-ac-aside-copy">
          <p className="uy-ac-aside-index">{aside.eyebrow}</p>
          <h2 className="uy-ac-statement">
            {aside.lead}
            {aside.tail ? (
              <>
                {' '}
                <span>{aside.tail}</span>
              </>
            ) : null}
          </h2>
          <p className="uy-ac-aside-lede">{aside.body}</p>
          {aside.points?.length ? (
            <ul className="uy-ac-points">
              {aside.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          ) : null}
        </div>
        {aside.note ? (
          <p className="uy-ac-aside-foot">
            {NoteIcon ? <NoteIcon size={16} aria-hidden="true" /> : null}
            {aside.note}
          </p>
        ) : null}
      </aside>

      <div className="uy-ac-panel">
        <div className="uy-ac-top">
          <Link href={back.href} className="uy-ac-back">
            <ArrowLeft size={17} aria-hidden="true" />
            {back.label}
          </Link>
        </div>

        <main className="uy-ac-body">
          <div className={wide ? 'uy-ac-col uy-ac-col-wide' : 'uy-ac-col'}>
            <div className="uy-ac-head">
              <p className="uy-eyebrow">{eyebrow}</p>
              <h1 className="uy-ac-title">{title}</h1>
              {subtitle ? <p className="uy-ac-sub">{subtitle}</p> : null}
            </div>
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
