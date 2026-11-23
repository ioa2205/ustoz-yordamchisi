'use client'

import { useDraggable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { useLocale, useTranslations } from 'next-intl'
import type { DashboardClassroom } from '@/components/dashboard/model'
import { formatTime } from '@/lib/dates'
import { describeEventLines, prepState, type Placed } from '../week-model'

export interface SlotCardProps {
  placed: Placed
  axisStart: number
  minuteHeight: number
  classrooms: ReadonlyMap<string, DashboardClassroom>
  draggable: boolean
  onSelect: (placed: Placed) => void
}

function PrepDot({ prep, label }: { prep: 'ready' | 'draft' | 'none'; label: string }) {
  if (prep === 'none') {
    return (
      <span className="yd-prep-dot" data-prep="none" title={label} aria-hidden="true">
        <svg width="9" height="9" viewBox="0 0 9 9" fill="none">
          <circle cx="4.5" cy="4.5" r="3.5" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </span>
    )
  }
  return <span className="yd-prep-dot" data-prep={prep} title={label} aria-hidden="true" />
}

export function SlotCard({
  placed,
  axisStart,
  minuteHeight,
  classrooms,
  draggable,
  onSelect,
}: SlotCardProps) {
  const t = useTranslations('app')
  const locale = useLocale()
  const { event, top, height, col, cols } = placed
  const canDrag = draggable && event.type !== 'GOOGLE'

  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: event.id,
    disabled: !canDrag,
    data: { event, startMin: top },
  })

  const lines = describeEventLines(event, classrooms)
  const prep = prepState(event)
  const prepLabel =
    prep === 'ready'
      ? t('week.prep.ready')
      : prep === 'draft'
        ? t('week.prep.draft')
        : prep === 'none'
          ? t('week.prep.none')
          : null

  const start = new Date(event.startsAt)
  const end = new Date(event.endsAt)
  const timeRange = `${formatTime(start, locale)}–${formatTime(end, locale)}`
  const subLine = lines.topic ?? lines.subject ?? event.location ?? null
  const topPx = Math.max(0, (top - axisStart) * minuteHeight)
  const heightPx = Math.max(24, height * minuteHeight - 2)
  const widthPct = 100 / cols
  const leftPct = col * widthPct

  const style: React.CSSProperties = {
    top: topPx,
    height: heightPx,
    left: `calc(${leftPct}% + 3px)`,
    width: `calc(${widthPct}% - 6px)`,
    transform: transform ? CSS.Translate.toString(transform) : undefined,
  }

  const ariaLabel = [timeRange, lines.primary, subLine, prepLabel]
    .filter((item): item is string => Boolean(item))
    .join(' · ')

  return (
    <button
      ref={setNodeRef}
      type="button"
      className="yd-week-slot"
      data-testid={`week-slot-${event.id}`}
      data-type={event.type}
      data-dragging={isDragging ? '' : undefined}
      style={style}
      aria-label={ariaLabel}
      onClick={() => onSelect(placed)}
      {...(canDrag ? listeners : {})}
      {...(canDrag ? attributes : {})}
    >
      <span className="yd-week-slot-top">
        <span className="yd-week-slot-title">{lines.primary}</span>
        {event.type === 'GOOGLE' ? (
          <span className="yd-week-g" aria-hidden="true">
            G
          </span>
        ) : prep !== 'not-lesson' && prepLabel ? (
          <PrepDot prep={prep} label={prepLabel} />
        ) : null}
      </span>
      {heightPx >= 40 && subLine ? <span className="yd-week-slot-sub">{subLine}</span> : null}
      {heightPx >= 58 ? <span className="yd-week-slot-time">{timeRange}</span> : null}
    </button>
  )
}
