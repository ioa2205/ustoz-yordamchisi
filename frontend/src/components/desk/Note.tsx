import type { ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import { cx } from '@/lib/cx'
import { Spark } from './Spark'

export type NoteTone = 'info' | 'success' | 'danger' | 'assistant'

/** Soft callout banner (`info` sky, `success` green, `danger` red, `assistant` amber + spark). */
export function Note({
  tone = 'info',
  title,
  icon,
  action,
  children,
  className,
}: {
  tone?: NoteTone | undefined
  title?: ReactNode
  icon?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string | undefined
}) {
  const lead =
    icon ??
    (tone === 'assistant' ? (
      <Spark size="sm" />
    ) : tone === 'success' ? (
      <CheckCircle2 size={16} strokeWidth={1.75} aria-hidden="true" />
    ) : tone === 'danger' ? (
      <AlertTriangle size={16} strokeWidth={1.75} aria-hidden="true" />
    ) : (
      <Info size={16} strokeWidth={1.75} aria-hidden="true" />
    ))

  return (
    <div className={cx('yd-note', className)} data-tone={tone}>
      <span className="yd-note-lead" aria-hidden="true">
        {lead}
      </span>
      <div className="yd-note-body">
        {title ? <div className="yd-note-title">{title}</div> : null}
        <div>{children}</div>
      </div>
      {action}
    </div>
  )
}
