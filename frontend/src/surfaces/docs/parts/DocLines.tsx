'use client'

import { useTranslations } from 'next-intl'
import { Plus, Trash2 } from 'lucide-react'
import { Button, IconButton } from '@/components/desk'

/**
 * A list of short lines (objectives, materials, tags) edited in place.
 * Saves on blur when changed; adding or removing commits immediately.
 */
export function DocLines({
  value,
  onCommit,
  placeholder,
  emptyLabel,
  label,
}: {
  value: string[]
  onCommit: (next: string[]) => void
  placeholder: string
  emptyLabel: string
  label: string
}) {
  const t = useTranslations('app.docs.lines')

  return (
    <div className="yd-doc-lines">
      {value.length === 0 ? <p className="yd-doc-hint">{emptyLabel}</p> : null}
      {value.length > 0 ? (
        <ul className="yd-doc-lines-list" aria-label={label}>
          {value.map((item, index) => (
            <li key={`${index}-${item}`} className="yd-doc-line-row">
              <span className="yd-doc-line-dot" aria-hidden="true" />
              <input
                className="yd-doc-line-input"
                defaultValue={item}
                aria-label={`${label} ${index + 1}`}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.currentTarget.blur()
                }}
                onBlur={(event) => {
                  const text = event.target.value.trim()
                  if (text === item) return
                  const next = [...value]
                  if (text) next[index] = text
                  else next.splice(index, 1)
                  onCommit(next)
                }}
              />
              <IconButton
                size="sm"
                label={`${t('remove')}: ${item}`}
                icon={<Trash2 size={15} strokeWidth={1.75} />}
                onClick={() => onCommit(value.filter((_, i) => i !== index))}
              />
            </li>
          ))}
        </ul>
      ) : null}
      <form
        className="yd-doc-line-add"
        onSubmit={(event) => {
          event.preventDefault()
          const form = event.currentTarget
          const input = form.elements.namedItem('line') as HTMLInputElement
          const text = input.value.trim()
          if (!text) return
          onCommit([...value, text])
          input.value = ''
        }}
      >
        <input
          name="line"
          className="yd-input"
          placeholder={placeholder}
          aria-label={placeholder}
          maxLength={300}
        />
        <Button type="submit" tone="quiet" icon={<Plus size={16} strokeWidth={1.75} aria-hidden="true" />}>
          {t('add')}
        </Button>
      </form>
    </div>
  )
}
