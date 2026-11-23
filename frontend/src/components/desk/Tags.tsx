import { BookOpen, ClipboardCheck, FileText, Presentation } from 'lucide-react'
import { cx } from '@/lib/cx'
import type { HeatTone } from '@/features/grades/gradebook-compute'
import type { DocKind } from '@/lib/routes'

const KIND_ICON: Record<DocKind, typeof FileText> = {
  lesson: FileText,
  slides: Presentation,
  quiz: ClipboardCheck,
  handout: BookOpen,
}

/** Semantic document-kind capsule with dot, icon and visible label (§6.5). */
export function KindTag({
  kind,
  label,
  className,
}: {
  kind: DocKind
  label: string
  className?: string | undefined
}) {
  const Icon = KIND_ICON[kind]
  return (
    <span className={cx('yd-kindtag', className)} data-kind={kind}>
      <span className="yd-kindtag-dot" aria-hidden="true" />
      <Icon size={13} strokeWidth={1.75} aria-hidden="true" />
      <span>{label}</span>
    </span>
  )
}

/**
 * Assignment mark pill using heat tones (`high` green, `mid` neutral, `low` red).
 * Always displays the numeric score so color is never the sole indicator.
 */
export function Mark({
  score,
  maxScore,
  tone,
  showMax = false,
  emptyLabel = '—',
  className,
}: {
  score: number | null | undefined
  maxScore?: number | undefined
  tone?: HeatTone | undefined
  showMax?: boolean | undefined
  emptyLabel?: string | undefined
  className?: string | undefined
}) {
  if (score === null || score === undefined) {
    return (
      <span className={cx('yd-mark', className)} data-empty="">
        {emptyLabel}
      </span>
    )
  }

  return (
    <span className={cx('yd-mark', className)} data-tone={tone}>
      <span>{score}</span>
      {showMax && maxScore !== undefined ? <span className="yd-mark-max">/{maxScore}</span> : null}
    </span>
  )
}
