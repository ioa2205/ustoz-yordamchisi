'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { Check, CloudOff, CloudUpload, Inbox, RotateCw, TriangleAlert } from 'lucide-react'
import { cx } from '@/lib/cx'
import { Button } from './Button'
import { Chip } from './Chip'

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'failed'

export function Empty({
  icon,
  mark,
  title,
  body,
  action,
  tone,
  className,
}: {
  icon?: ReactNode
  mark?: ReactNode
  title: ReactNode
  body?: ReactNode
  action?: ReactNode
  tone?: 'ok' | undefined
  className?: string | undefined
}) {
  return (
    <div className={cx('yd-empty', className)}>
      {mark ?? (
        <span className="yd-empty-mark yd-empty-object" data-tone={tone} aria-hidden="true">
          {icon ?? <Inbox size={22} strokeWidth={1.75} />}
        </span>
      )}
      <p className="yd-empty-title">{title}</p>
      {body ? <p className="yd-empty-body">{body}</p> : null}
      {action}
    </div>
  )
}

export function Problem({
  title,
  body,
  retryLabel,
  onRetry,
  titleAs: Title = 'p',
  className,
}: {
  title: ReactNode
  body?: ReactNode
  retryLabel?: string | undefined
  onRetry?: (() => void) | undefined
  titleAs?: 'h1' | 'h2' | 'p'
  className?: string | undefined
}) {
  return (
    <div className={cx('yd-empty', className)} role="alert">
      <span className="yd-empty-mark" aria-hidden="true">
        <TriangleAlert size={22} strokeWidth={1.75} />
      </span>
      <Title className="yd-empty-title">{title}</Title>
      {body ? <p className="yd-empty-body">{body}</p> : null}
      {onRetry && retryLabel ? (
        <Button
          tone="quiet"
          icon={<RotateCw size={16} strokeWidth={1.75} aria-hidden="true" />}
          onClick={onRetry}
        >
          {retryLabel}
        </Button>
      ) : null}
    </div>
  )
}

/** Polite live save indicator (`saving`, `saved` for 4s, `failed`). */
export function SaveState({
  status,
  labels,
  className,
}: {
  status: SaveStatus
  labels: { saving: string; saved: string; failed: string }
  className?: string | undefined
}) {
  const [shown, setShown] = useState<SaveStatus>(status)

  useEffect(() => {
    setShown(status)
    if (status !== 'saved') return
    const timer = window.setTimeout(() => setShown('idle'), 4000)
    return () => window.clearTimeout(timer)
  }, [status])

  return (
    <span role="status" aria-live="polite" aria-atomic="true" className={cx('yd-savestate', className)}>
      {shown === 'saving' ? (
        <Chip icon={<CloudUpload size={13} strokeWidth={1.75} aria-hidden="true" />}>
          {labels.saving}
        </Chip>
      ) : shown === 'saved' ? (
        <Chip tone="green" icon={<Check size={13} strokeWidth={1.75} aria-hidden="true" />}>
          {labels.saved}
        </Chip>
      ) : shown === 'failed' ? (
        <Chip tone="red" icon={<CloudOff size={13} strokeWidth={1.75} aria-hidden="true" />}>
          {labels.failed}
        </Chip>
      ) : null}
    </span>
  )
}
