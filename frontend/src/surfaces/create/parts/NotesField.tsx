'use client'

import { useTranslations } from 'next-intl'
import { Field, Textarea } from '@/components/desk'

export function NotesField({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  const t = useTranslations('app.create.fields')

  return (
    <Field id="notes" label={t('notes')} optional={t('notesOptional')}>
      <Textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={t('notesPlaceholder')}
        rows={3}
        maxLength={2000}
      />
    </Field>
  )
}
