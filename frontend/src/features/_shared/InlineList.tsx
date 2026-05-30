'use client'

import { Plus, X } from 'lucide-react'
import { useState } from 'react'
import { Button, Input, cn } from '@app/ui'

/**
 * A controlled list-of-strings editor used for objectives/materials and
 * other bullet-style lesson sections. Adds blur-based commit so callers
 * only see whole-list patches.
 */
export interface InlineListProps {
  value: string[]
  onChange: (next: string[]) => void
  placeholder?: string
  emptyLabel?: string
  addLabel?: string
}

export function InlineList({
  value,
  onChange,
  placeholder,
  emptyLabel,
  addLabel = 'Add',
}: InlineListProps) {
  const [draft, setDraft] = useState('')

  return (
    <div className="space-y-2">
      {value.length === 0 ? (
        <p className="text-sm text-muted-foreground">{emptyLabel}</p>
      ) : (
        <ul className="space-y-1.5">
          {value.map((item, idx) => (
            <li key={`${idx}-${item}`} className="flex items-center gap-2">
              <Input
                value={item}
                onChange={(e) => {
                  const next = [...value]
                  next[idx] = e.target.value
                  onChange(next)
                }}
                placeholder={placeholder}
                className="flex-1"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Remove"
                onClick={() => onChange(value.filter((_, i) => i !== idx))}
                className="size-8 shrink-0"
              >
                <X className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form
        className={cn('flex items-center gap-2')}
        onSubmit={(e) => {
          e.preventDefault()
          const trimmed = draft.trim()
          if (!trimmed) return
          onChange([...value, trimmed])
          setDraft('')
        }}
      >
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={placeholder}
          className="flex-1"
        />
        <Button type="submit" variant="outline" size="sm">
          <Plus className="mr-1 size-3.5" />
          {addLabel}
        </Button>
      </form>
    </div>
  )
}
