import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { cx } from '@/lib/cx'

export function Wrap({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('uy-wrap uyd-wrap', className)}>{children}</div>
}

export function CtaLink({
  href,
  children,
  tone = 'ink',
  arrow = true,
}: {
  href: string
  children: ReactNode
  tone?: 'ink' | 'outline'
  arrow?: boolean
}) {
  return (
    <Link href={href} className={cx('uy-btn', tone === 'outline' && 'uy-btn-outline')}>
      {children}
      {arrow ? <ArrowRight size={17} aria-hidden="true" /> : null}
    </Link>
  )
}

export function SiteBrand({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="uyd-brand" aria-label="Ustoz-Yordamchisi">
      Ustoz-Yordamchisi
    </Link>
  )
}
