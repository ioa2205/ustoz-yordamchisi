import type { ReactNode } from 'react'
import { Inbox, RotateCw, TriangleAlert } from 'lucide-react'

/** Placeholder rows while a list loads: the same rhythm as the real rows. */
export function LoadingRows({ rows = 4, label }: { rows?: number; label: string }) {
  return (
    <div role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="ua-skel-row">
          <span className="ua-skel" style={{ width: 44, height: 44, borderRadius: 12 }} />
          <span style={{ flex: 1, display: 'grid', gap: 8 }}>
            <span className="ua-skel" style={{ width: `${62 - index * 7}%` }} />
            <span className="ua-skel" style={{ width: `${38 - index * 4}%`, height: 11 }} />
          </span>
        </div>
      ))}
    </div>
  )
}

/**
 * A page's outline while its code and data arrive (the route `loading.tsx`
 * files). `head={false}` is for pages inside a layout that already draws the
 * head and tabs (a class, Settings).
 */
export function PageSkeleton({ label, head = true }: { label: string; head?: boolean }) {
  const body = (
    <div className="ua-card">
      <LoadingRows rows={5} label={label} />
    </div>
  )
  if (!head) return body
  return (
    <div className="ua-page">
      <div className="ua-skel-head" aria-hidden="true">
        <span className="ua-skel" style={{ width: 110, height: 12 }} />
        <span className="ua-skel" style={{ width: 'min(360px, 72%)', height: 40, borderRadius: 12 }} />
        <span className="ua-skel" style={{ width: 'min(280px, 56%)' }} />
      </div>
      {body}
    </div>
  )
}

/** Nothing here yet: what this place is for, and the one way to start. */
export function Empty({
  icon,
  mark,
  title,
  body,
  action,
  tone,
}: {
  /** An icon inside the standard grey tile. */
  icon?: ReactNode
  /** Replaces the tile entirely (e.g. a content kind's plate). */
  mark?: ReactNode
  title: ReactNode
  body?: ReactNode
  action?: ReactNode
  tone?: 'ok' | undefined
}) {
  return (
    <div className="ua-empty">
      {mark ?? (
        <span className="ua-empty-mark" data-tone={tone} aria-hidden="true">
          {icon ?? <Inbox size={22} />}
        </span>
      )}
      <b>{title}</b>
      {body ? <p>{body}</p> : null}
      {action}
    </div>
  )
}

/** Something failed to load: say so plainly, and offer the retry. */
export function Problem({
  title,
  body,
  retryLabel,
  onRetry,
}: {
  title: ReactNode
  body?: ReactNode
  retryLabel?: string | undefined
  onRetry?: (() => void) | undefined
}) {
  return (
    <div className="ua-empty" role="alert">
      <span className="ua-empty-mark" aria-hidden="true">
        <TriangleAlert size={22} />
      </span>
      <b>{title}</b>
      {body ? <p>{body}</p> : null}
      {onRetry && retryLabel ? (
        <button type="button" className="ua-retry" onClick={onRetry}>
          <RotateCw size={16} aria-hidden="true" />
          {retryLabel}
        </button>
      ) : null}
    </div>
  )
}
