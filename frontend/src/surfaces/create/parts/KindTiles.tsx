'use client'

import { useRef, type KeyboardEvent } from 'react'
import { useTranslations } from 'next-intl'
import { ClipboardCheck, FileText, Folder, Presentation } from 'lucide-react'
import { Note, Spark } from '@/components/desk'
import type { DocKind } from '@/lib/routes'
import { CAN_DRAFT } from '../capabilities'
import { DOC_KINDS } from '../create-request'

const KIND_ICON = {
  lesson: FileText,
  slides: Presentation,
  quiz: ClipboardCheck,
  handout: Folder,
} as const

export function KindTiles({
  value,
  onChange,
  disabled = false,
}: {
  value: DocKind
  onChange: (kind: DocKind) => void
  disabled?: boolean | undefined
}) {
  const t = useTranslations('app.create')
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const current = Math.max(0, DOC_KINDS.indexOf(value))

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (disabled) return
    const delta: Record<string, number> = {
      ArrowRight: 1,
      ArrowDown: 1,
      ArrowLeft: -1,
      ArrowUp: -1,
    }
    let next: number | null = null
    if (event.key in delta) {
      next = (current + delta[event.key]! + DOC_KINDS.length) % DOC_KINDS.length
    } else if (event.key === 'Home') {
      next = 0
    } else if (event.key === 'End') {
      next = DOC_KINDS.length - 1
    }
    if (next === null) return
    event.preventDefault()
    const nextKind = DOC_KINDS[next]
    if (!nextKind) return
    onChange(nextKind)
    refs.current[next]?.focus()
  }

  return (
    <div className="yd-create-kind-wrap">
      <div className="yd-field">
        <span className="yd-label">{t('kindLabel')}</span>
        <div
          className="yd-create-kinds"
          role="radiogroup"
          aria-label={t('kindLabel')}
          onKeyDown={onKeyDown}
        >
          {DOC_KINDS.map((kind, index) => {
            const Icon = KIND_ICON[kind]
            const selected = value === kind
            const canDraft = CAN_DRAFT[kind]
            return (
              <button
                key={kind}
                ref={(node) => {
                  refs.current[index] = node
                }}
                type="button"
                role="radio"
                aria-checked={selected}
                tabIndex={selected ? 0 : -1}
                disabled={disabled}
                className="yd-create-tile"
                onClick={() => onChange(kind)}
              >
                <span className="yd-create-tile-head">
                  <span className="yd-create-tile-icon" aria-hidden="true">
                    <Icon size={16} strokeWidth={1.75} />
                  </span>
                  {canDraft ? <Spark size="sm" /> : null}
                </span>
                <span className="yd-create-tile-title">{t(`kindTiles.${kind}.title`)}</span>
                <span className="yd-create-tile-sub">{t(`kindTiles.${kind}.sub`)}</span>
              </button>
            )
          })}
        </div>
      </div>

      {!CAN_DRAFT[value] ? (
        <Note tone="info">{t(`blankNotice.${value}`)}</Note>
      ) : null}
    </div>
  )
}
