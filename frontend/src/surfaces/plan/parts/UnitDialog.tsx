'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import type { SyllabusUnit } from '@app/types'
import { Button, Dialog, Field, Input, Textarea } from '@/components/desk'

export interface UnitFormPayload {
  title: string
  description: string | null
}

export function UnitDialog({
  open,
  onOpenChange,
  unit,
  saving,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  unit?: SyllabusUnit | null | undefined
  saving: boolean
  onSubmit: (payload: UnitFormPayload) => Promise<void> | void
}) {
  const t = useTranslations('app')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [titleError, setTitleError] = useState<string | undefined>(undefined)

  useEffect(() => {
    if (!open) return
    setTitle(unit?.title ?? '')
    setDescription(unit?.description ?? '')
    setTitleError(undefined)
  }, [open, unit])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) {
      setTitleError(t('plan.dialogs.unitDialog.titleRequired'))
      return
    }
    const descTrimmed = description.trim()
    await onSubmit({
      title: trimmed,
      description: descTrimmed || null,
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title={
        unit
          ? t('plan.dialogs.unitDialog.editTitle')
          : t('plan.dialogs.unitDialog.createTitle')
      }
      closeLabel={t('common.close')}
    >
      <form className="yd-plan-form" onSubmit={handleSubmit} noValidate>
        <Field label={t('plan.dialogs.unitDialog.title')} error={titleError}>
          <Input
            value={title}
            onChange={(event) => {
              setTitle(event.target.value)
              if (titleError) setTitleError(undefined)
            }}
            placeholder={t('plan.dialogs.unitDialog.titlePlaceholder')}
            maxLength={200}
            autoFocus
          />
        </Field>
        <Field
          label={t('plan.dialogs.unitDialog.description')}
          optional={t('plan.states.optional')}
        >
          <Textarea
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={t('plan.dialogs.unitDialog.descriptionPlaceholder')}
            maxLength={2000}
          />
        </Field>
        <div className="yd-plan-form-foot">
          <Button
            tone="quiet"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            {t('common.cancel')}
          </Button>
          <Button type="submit" tone="primary" loading={saving} disabled={saving}>
            {t('plan.dialogs.unitDialog.save')}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
