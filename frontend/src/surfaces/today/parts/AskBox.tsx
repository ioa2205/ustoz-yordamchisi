'use client'

import { useId, useState, type FormEvent } from 'react'
import { ArrowRight, Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Card } from '@/components/desk/Card'
import { IconButton } from '@/components/desk/IconButton'

export interface AskBoxProps {
  onAsk: (text: string) => void
}

/**
 * Shortcut into the hub's Create section seeded with the typed topic (§5.1).
 * Not a separate assistant chat input.
 */
export function AskBox({ onAsk }: AskBoxProps) {
  const t = useTranslations('app')
  const inputId = useId()
  const [value, setValue] = useState('')

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const text = value.trim()
    onAsk(text)
    setValue('')
  }

  return (
    <Card as="section" className="yd-today-ask-card">
      <form onSubmit={handleSubmit} className="yd-today-ask-form">
        <label htmlFor={inputId} className="yd-today-ask-label">
          <Plus size={15} strokeWidth={2} aria-hidden="true" />
          <span>{t('today.ask.label')}</span>
        </label>
        <div className="yd-today-ask-row">
          <input
            id={inputId}
            type="text"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={t('today.ask.placeholder')}
            className="yd-today-ask-input"
            autoComplete="off"
          />
          <IconButton
            type="submit"
            tone="primary"
            size="md"
            label={t('today.ask.submit')}
            icon={<ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />}
          />
        </div>
      </form>
    </Card>
  )
}
