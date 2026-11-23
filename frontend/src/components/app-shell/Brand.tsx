'use client'

import Link from 'next/link'
import { UstozMark } from '@/components/brand/UstozMark'
import { routes } from '@/lib/routes'

/**
 * The lockup the app chrome carries — the arch mark and the two-line wordmark,
 * drawn by `.uy-brand` (site.css) so it is the same mark the public site and
 * the account flow use. In the app it is always the way back to Today.
 */
export function Brand({
  className,
  onNavigate,
}: {
  className?: string | undefined
  onNavigate?: (() => void) | undefined
}) {
  return (
    <Link
      href={routes.today()}
      className={className ? `uy-brand ${className}` : 'uy-brand'}
      aria-label="Ustoz Yordamchisi"
      {...(onNavigate ? { onClick: onNavigate } : {})}
    >
      <UstozMark />
      <span aria-hidden="true">
        <b>ustoz</b>
        <small>yordamchisi</small>
      </span>
    </Link>
  )
}
